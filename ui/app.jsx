const { useState, useEffect, useCallback } = React;


// ── CONFIG ────────────────────────────────────────────────────────────────────
// En production : remplacer par l'IP de ton VPS
const API = "http://173.249.20.244:8000";

// ── MOCK DATA (utilisé si l'API n'est pas joignable) ─────────────────────────
const MOCK = {
  system: {
    cpu_percent: 34, cpu_count: 4,
    ram_total_gb: 8, ram_used_gb: 4.2, ram_percent: 52,
    disk_total_gb: 80, disk_used_gb: 31, disk_percent: 38.8,
    net_sent_mb: 2341, net_recv_mb: 8921,
    uptime_hours: 312, timestamp: new Date().toISOString(),
  },
  info: { hostname: "vmi3024229", ip: "173.249.20.244", os: "Ubuntu 22.04.3 LTS", kernel: "5.15.0-91-generic", docker: "Docker version 24.0.7", server: "vmi3024229" },
  services: [
    { name: "odoo",      status: "running",  port: 8069, image: "odoo:18",             uptime: "Up 3 days",   url: "http://173.249.20.244:8069" },
    { name: "nextcloud", status: "running",  port: 8082, image: "nextcloud:latest",    uptime: "Up 3 days",   url: "http://173.249.20.244:8082" },
    { name: "n8n",       status: "running",  port: 5678, image: "n8nio/n8n:latest",    uptime: "Up 2 days",   url: "http://173.249.20.244:5678" },
    { name: "mautic",    status: "stopped",  port: 8083, image: "mautic/mautic",       uptime: "-",           url: "http://173.249.20.244:8083" },
    { name: "erpnext",   status: "running",  port: 8080, image: "frappe/erpnext",      uptime: "Up 1 day",    url: "http://173.249.20.244:8080" },
  ],
  alerts: { alerts: [
    { level: "warning",  message: "RAM élevée : 52%", service: "system" },
    { level: "critical", message: "Secret en clair détecté dans n8n (JWT par défaut)", service: "n8n" },
    { level: "ok",       message: "CPU nominal : 34%", service: "system" },
    { level: "warning",  message: "Dernier backup il y a 48h", service: "backup" },
  ]},
  secrets: { issues: [
    { service: "odoo",  severity: "critical", issue: "Mot de passe trivial (= username)", fix: "Migrer vers Ansible Vault" },
    { service: "n8n",   severity: "critical", issue: "JWT Secret : valeur par défaut non changée", fix: "Générer une clé aléatoire 32 chars" },
    { service: "n8n",   severity: "critical", issue: "Encryption Key : valeur par défaut", fix: "Générer une clé aléatoire 32 chars" },
    { service: "nextcloud", severity: "critical", issue: "Mot de passe simple (nextcloud123)", fix: "Migrer vers Ansible Vault" },
  ], total: 4 },
  backups: {
    files: "-rw-r--r-- 1 root root 142M Dec 12 02:00 odoo_20241212_020001.tar.gz\n-rw-r--r-- 1 root root  89M Dec 12 02:05 nextcloud_20241212_020530.tar.gz\n-rw-r--r-- 1 root root  12M Dec 11 02:00 n8n_20241211_020001.tar.gz",
    log: "[2024-12-12 02:00] Backup odoo OK\n[2024-12-12 02:05] Backup nextcloud OK\n[2024-12-11 02:00] Backup n8n OK\n[2024-12-10 02:00] Backup FAILED: disk space low",
  },
  logs: { logs: `[2024-12-12T08:42:11] INFO  odoo-web-1      | HTTP GET /web/dataset/call_kw 200\n[2024-12-12T08:42:09] INFO  nextcloud-app-1 | POST /index.php/apps/files 200\n[2024-12-12T08:41:55] WARN  n8n-app-1       | Workflow execution slow (4.2s)\n[2024-12-12T08:41:33] INFO  n8n-app-1       | Workflow "Sync CRM" executed OK\n[2024-12-12T08:41:10] ERROR odoo-web-1      | Connection pool timeout\n[2024-12-12T08:40:58] INFO  nextcloud-app-1 | User admin logged in\n[2024-12-12T08:40:22] INFO  odoo-web-1      | HTTP POST /web/dataset/call_kw 200\n[2024-12-12T08:39:45] WARN  erpnext-1       | Slow query detected (2.1s)` },
};

// ── FETCH HELPER ──────────────────────────────────────────────────────────────
async function apiFetch(path, opts = {}) {
  try {
    const r = await fetch(`${API}${path}`, { ...opts, headers: { "Content-Type": "application/json" } });
    return await r.json();
  } catch {
    return null; // retourne null → le composant utilise MOCK
  }
}

// ── ICONS ─────────────────────────────────────────────────────────────────────
const Icon = ({ name, size = 18 }) => {
  const icons = {
    dashboard:  "M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z",
    server:     "M20 2H4c-1.1 0-2 .9-2 2v4c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 6H4V4h16v4zm0 4H4c-1.1 0-2 .9-2 2v4c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2v-4c0-1.1-.9-2-2-2zm0 6H4v-4h16v4z",
    deploy:     "M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z",
    monitor:    "M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z",
    backup:     "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z",
    logs:       "M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z",
    lock:       "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z",
    play:       "M8 5v14l11-7z",
    stop:       "M6 6h12v12H6z",
    restart:    "M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z",
    alert:      "M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z",
    check:      "M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
    cpu:        "M9 2H7v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-2V2h-2v2H9V2zm6 14H9v-2h6v2zm2-4H7v-2h10v2z",
    disk:       "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm0-12c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4z",
    network:    "M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3a4.237 4.237 0 0 0-6 0zm-4-4 2 2a7.074 7.074 0 0 1 10 0l2-2C15.14 9.14 8.87 9.14 5 13z",
    close:      "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
    refresh:    "M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z",
    settings:   "M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z",
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d={icons[name] || icons.dashboard} />
    </svg>
  );
};

// ── GAUGE ─────────────────────────────────────────────────────────────────────
const Gauge = ({ value, label, color }) => {
  const r = 36, cx = 44, cy = 44;
  const circ = 2 * Math.PI * r;
  const dash = circ * (value / 100);
  const col = value > 85 ? "#ef4444" : value > 70 ? "#f97316" : color;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <svg width={88} height={88} viewBox="0 0 88 88">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1e2d3d" strokeWidth={8} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={col} strokeWidth={8}
          strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{ transition: "stroke-dasharray 0.8s ease" }} />
        <text x={cx} y={cy + 2} textAnchor="middle" dominantBaseline="middle"
          fill={col} fontSize="14" fontWeight="700" fontFamily="'JetBrains Mono', monospace">
          {value}%
        </text>
      </svg>
      <span style={{ fontSize: 11, color: "#64748b", letterSpacing: "0.08em", textTransform: "uppercase" }}>{label}</span>
    </div>
  );
};

// ── SERVICE BADGE ─────────────────────────────────────────────────────────────
const statusStyle = s => ({
  running:    { bg: "#0f2a1a", dot: "#22c55e", text: "#22c55e" },
  stopped:    { bg: "#2a0f0f", dot: "#ef4444", text: "#ef4444" },
  restarting: { bg: "#2a1e0f", dot: "#f97316", text: "#f97316" },
  unknown:    { bg: "#1e1e2e", dot: "#64748b", text: "#64748b" },
}[s] || { bg: "#1e1e2e", dot: "#64748b", text: "#64748b" });

// ── MAIN APP ──────────────────────────────────────────────────────────────────
function CloudOpsDashboard() {
  const [tab, setTab]         = useState("dashboard");
  const [data, setData]       = useState({ system: MOCK.system, info: MOCK.info, services: MOCK.services, alerts: MOCK.alerts, secrets: MOCK.secrets, backups: MOCK.backups, logs: MOCK.logs });
  const [loading, setLoading] = useState({});
  const [toast, setToast]     = useState(null);
  const [actionLog, setActionLog] = useState([]);
  const [selService, setSelService] = useState(null);
  const [logOutput, setLogOutput]   = useState("");

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const setLoad = (k, v) => setLoading(l => ({ ...l, [k]: v }));

  const refresh = useCallback(async () => {
    setLoad("global", true);
    const [sys, inf, svc, alr] = await Promise.all([
      apiFetch("/api/system/metrics"),
      apiFetch("/api/system/info"),
      apiFetch("/api/services"),
      apiFetch("/api/alerts"),
    ]);
    setData(d => ({
      ...d,
      system:   sys  || MOCK.system,
      info:     inf  || MOCK.info,
      services: svc  || MOCK.services,
      alerts:   alr  || MOCK.alerts,
    }));
    setLoad("global", false);
  }, []);

  useEffect(() => { refresh(); const t = setInterval(refresh, 15000); return () => clearInterval(t); }, [refresh]);

  const doAction = async (service, action) => {
    const key = `${service}_${action}`;
    setLoad(key, true);
    showToast(`${action} → ${service}...`, "info");
    const res = await apiFetch("/api/services/action", {
      method: "POST",
      body: JSON.stringify({ service, action }),
    });
    setLoad(key, false);
    const entry = { time: new Date().toLocaleTimeString("fr-FR"), service, action, success: res?.success ?? true, output: res?.output || "Commande simulée (démo)" };
    setActionLog(l => [entry, ...l.slice(0, 19)]);
    showToast(res?.success !== false ? `✓ ${service} ${action} OK` : `✗ Erreur sur ${service}`, res?.success !== false ? "success" : "error");
    refresh();
  };

  const fetchLogs = async (service) => {
    setSelService(service);
    setLogOutput("Chargement...");
    const res = await apiFetch(`/api/services/${service}/logs?lines=80`);
    setLogOutput(res?.logs || MOCK.logs.logs);
  };

  const runBackup = async (service) => {
    setLoad(`backup_${service}`, true);
    showToast(`Backup ${service} en cours...`, "info");
    const res = await apiFetch("/api/backups/run", { method: "POST", body: JSON.stringify({ service }) });
    setLoad(`backup_${service}`, false);
    showToast(res?.success !== false ? `✓ Backup ${service} terminé` : `✗ Backup ${service} échoué`, res?.success !== false ? "success" : "error");
  };

  const { system: sys, info, services, alerts, secrets, backups } = data;
  const runningCount = services.filter(s => s.status === "running").length;
  const critCount    = (alerts.alerts || []).filter(a => a.level === "critical").length;

  // ── CSS ───────────────────────────────────────────────────────────────────
  const css = `
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&family=Sora:wght@400;500;600;700;800&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #080e17; color: #e2e8f0; font-family: 'Sora', sans-serif; }
    ::-webkit-scrollbar { width: 4px; height: 4px; }
    ::-webkit-scrollbar-track { background: #0d1520; }
    ::-webkit-scrollbar-thumb { background: #1e3a5f; border-radius: 2px; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }
    @keyframes slideIn { from{transform:translateY(16px);opacity:0} to{transform:none;opacity:1} }
    @keyframes fadeIn { from{opacity:0} to{opacity:1} }
    @keyframes spin { to{transform:rotate(360deg)} }
    .spin { animation: spin 1s linear infinite; }
    .fade { animation: fadeIn 0.3s ease; }
    .slide { animation: slideIn 0.4s ease; }
    button:hover { filter: brightness(1.15); }
    button:active { transform: scale(0.97); }
    a { color: #38bdf8; text-decoration: none; }
    a:hover { text-decoration: underline; }
    pre { font-family: 'JetBrains Mono', monospace; font-size: 11px; line-height: 1.7; }
  `;

  const S = {
    shell:   { background: "#080e17", minHeight: "100vh", display: "flex" },
    sidebar: { width: 220, background: "#0a1628", borderRight: "1px solid #0f2342", display: "flex", flexDirection: "column", padding: "0 0 16px" },
    logo:    { padding: "20px 20px 16px", borderBottom: "1px solid #0f2342" },
    nav:     { flex: 1, padding: "8px 0", display: "flex", flexDirection: "column", gap: 2 },
    main:    { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
    topbar:  { background: "#0a1628", borderBottom: "1px solid #0f2342", padding: "12px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" },
    content: { flex: 1, overflowY: "auto", padding: "24px" },
    card:    { background: "#0d1a2e", border: "1px solid #0f2342", borderRadius: 12, padding: "20px" },
    grid2:   { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 },
    grid3:   { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16 },
    grid4:   { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 },
  };

  const navItem = (id, icon, label, badge) => {
    const active = tab === id;
    return (
      <button key={id} onClick={() => setTab(id)} style={{
        display: "flex", alignItems: "center", gap: 10, padding: "10px 16px 10px 20px",
        background: active ? "#0f2342" : "transparent", color: active ? "#38bdf8" : "#64748b",
        border: "none", cursor: "pointer", width: "100%", textAlign: "left",
        borderLeft: active ? "3px solid #38bdf8" : "3px solid transparent",
        borderRadius: "0 8px 8px 0", fontSize: 13, fontFamily: "inherit", fontWeight: active ? 600 : 400,
        transition: "all 0.2s",
      }}>
        <Icon name={icon} size={16} />
        <span style={{ flex: 1 }}>{label}</span>
        {badge > 0 && <span style={{ background: "#ef4444", color: "#fff", borderRadius: 8, padding: "1px 6px", fontSize: 10, fontWeight: 700 }}>{badge}</span>}
      </button>
    );
  };

  const statCard = (label, value, sub, color = "#38bdf8", icon) => (
    <div style={{ ...S.card, display: "flex", alignItems: "center", gap: 16 }} className="slide">
      <div style={{ width: 44, height: 44, borderRadius: 10, background: color + "22", display: "flex", alignItems: "center", justifyContent: "center", color, flexShrink: 0 }}>
        <Icon name={icon} size={22} />
      </div>
      <div>
        <div style={{ fontSize: 22, fontWeight: 800, color, fontFamily: "'JetBrains Mono', monospace" }}>{value}</div>
        <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color: "#475569", marginTop: 1 }}>{sub}</div>}
      </div>
    </div>
  );

  // ── TABS ──────────────────────────────────────────────────────────────────
  const renderDashboard = () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Stat row */}
      <div style={S.grid4}>
        {statCard("Services actifs", `${runningCount}/${services.length}`, `${services.length - runningCount} stoppé(s)`, "#22c55e", "server")}
        {statCard("CPU", `${sys.cpu_percent}%`, `${sys.cpu_count} cœurs`, sys.cpu_percent > 70 ? "#f97316" : "#38bdf8", "cpu")}
        {statCard("RAM", `${sys.ram_percent}%`, `${sys.ram_used_gb}/${sys.ram_total_gb} GB`, sys.ram_percent > 80 ? "#f97316" : "#a78bfa", "monitor")}
        {statCard("Alertes", critCount, `${(alerts.alerts || []).length} total`, critCount > 0 ? "#ef4444" : "#22c55e", "alert")}
      </div>

      <div style={S.grid2}>
        {/* Gauges */}
        <div style={{ ...S.card }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 16, letterSpacing: "0.06em", textTransform: "uppercase" }}>Ressources Système</div>
          <div style={{ display: "flex", justifyContent: "space-around", alignItems: "center", padding: "8px 0" }}>
            <Gauge value={sys.cpu_percent}  label="CPU"    color="#38bdf8" />
            <Gauge value={sys.ram_percent}  label="RAM"    color="#a78bfa" />
            <Gauge value={sys.disk_percent} label="Disque" color="#fb923c" />
          </div>
          <div style={{ display: "flex", justifyContent: "space-around", marginTop: 12, paddingTop: 12, borderTop: "1px solid #0f2342" }}>
            {[["Réseau ↑", sys.net_sent_mb + " MB", "#22c55e"], ["Réseau ↓", sys.net_recv_mb + " MB", "#38bdf8"], ["Uptime", sys.uptime_hours + "h", "#a78bfa"]].map(([l, v, c]) => (
              <div key={l} style={{ textAlign: "center" }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: c, fontFamily: "'JetBrains Mono', monospace" }}>{v}</div>
                <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Alertes */}
        <div style={{ ...S.card }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 16, letterSpacing: "0.06em", textTransform: "uppercase" }}>Alertes Actives</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {(alerts.alerts || []).map((a, i) => {
              const col = { critical: "#ef4444", warning: "#f97316", ok: "#22c55e" }[a.level] || "#64748b";
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: col + "15", borderRadius: 8, border: `1px solid ${col}30` }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: col, flexShrink: 0, animation: a.level === "critical" ? "pulse 1.5s infinite" : "none" }} />
                  <span style={{ fontSize: 13, color: "#e2e8f0", flex: 1 }}>{a.message}</span>
                  <span style={{ fontSize: 10, color: col, fontWeight: 600, textTransform: "uppercase" }}>{a.service}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Server info */}
      <div style={{ ...S.card }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 14, letterSpacing: "0.06em", textTransform: "uppercase" }}>Informations Serveur</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          {[["Hostname", info.hostname], ["IP Publique", info.ip], ["OS", info.os], ["Kernel", info.kernel], ["Docker", info.docker], ["VPS", info.server]].map(([k, v]) => (
            <div key={k} style={{ background: "#0a1628", borderRadius: 8, padding: "10px 14px" }}>
              <div style={{ fontSize: 10, color: "#475569", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>{k}</div>
              <div style={{ fontSize: 12, color: "#38bdf8", fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>{v}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderDeploy = () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: "#e2e8f0" }}>Gestion des Services</div>
          <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>Déploiement et contrôle via docker-compose</div>
        </div>
        <button onClick={refresh} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", background: "#0f2342", border: "1px solid #1e3a5f", borderRadius: 8, color: "#38bdf8", cursor: "pointer", fontSize: 12, fontFamily: "inherit" }}>
          <span className={loading.global ? "spin" : ""}><Icon name="refresh" size={14} /></span> Actualiser
        </button>
      </div>

      {services.map(svc => {
        const st = statusStyle(svc.status);
        return (
          <div key={svc.name} style={{ ...S.card, display: "flex", alignItems: "center", gap: 16 }} className="slide">
            {/* Status dot */}
            <div style={{ width: 42, height: 42, borderRadius: 10, background: st.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <span style={{ width: 12, height: 12, borderRadius: "50%", background: st.dot, animation: svc.status === "running" ? "pulse 2s infinite" : "none" }} />
            </div>
            {/* Info */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: "#e2e8f0", textTransform: "capitalize" }}>{svc.name}</span>
                <span style={{ fontSize: 10, fontWeight: 600, color: st.text, background: st.bg, padding: "2px 8px", borderRadius: 10, textTransform: "uppercase" }}>{svc.status}</span>
              </div>
              <div style={{ display: "flex", gap: 16, marginTop: 4 }}>
                <span style={{ fontSize: 11, color: "#475569", fontFamily: "'JetBrains Mono', monospace" }}>{svc.image}</span>
                <a href={svc.url} target="_blank" rel="noreferrer" style={{ fontSize: 11, color: "#38bdf8" }}>:{svc.port}</a>
                <span style={{ fontSize: 11, color: "#475569" }}>{svc.uptime}</span>
              </div>
            </div>
            {/* Actions */}
            <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
              {[
                { action: "start",   icon: "play",    col: "#22c55e", show: svc.status !== "running" },
                { action: "stop",    icon: "stop",    col: "#ef4444", show: svc.status === "running" },
                { action: "restart", icon: "restart", col: "#f97316", show: true },
                { action: "deploy",  icon: "deploy",  col: "#a78bfa", show: true },
              ].filter(b => b.show).map(({ action, icon, col }) => (
                <button key={action} onClick={() => doAction(svc.name, action)}
                  disabled={!!loading[`${svc.name}_${action}`]}
                  style={{ width: 34, height: 34, borderRadius: 8, background: col + "22", border: `1px solid ${col}44`, color: col, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s" }}
                  title={action}>
                  <span className={loading[`${svc.name}_${action}`] ? "spin" : ""}><Icon name={icon} size={14} /></span>
                </button>
              ))}
              <button onClick={() => { fetchLogs(svc.name); setTab("logs"); }}
                style={{ width: 34, height: 34, borderRadius: 8, background: "#38bdf822", border: "1px solid #38bdf844", color: "#38bdf8", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }} title="Logs">
                <Icon name="logs" size={14} />
              </button>
            </div>
          </div>
        );
      })}

      {/* Action log */}
      {actionLog.length > 0 && (
        <div style={{ ...S.card }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#64748b", marginBottom: 12, letterSpacing: "0.08em", textTransform: "uppercase" }}>Historique des actions</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 200, overflowY: "auto" }}>
            {actionLog.map((e, i) => (
              <div key={i} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 12, padding: "6px 10px", background: "#080e17", borderRadius: 6 }}>
                <span style={{ color: "#475569", fontFamily: "'JetBrains Mono', monospace" }}>{e.time}</span>
                <span style={{ color: e.success ? "#22c55e" : "#ef4444" }}>{e.success ? "✓" : "✗"}</span>
                <span style={{ color: "#38bdf8", textTransform: "capitalize", fontWeight: 600 }}>{e.service}</span>
                <span style={{ color: "#64748b" }}>{e.action}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const renderMonitor = () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: "#e2e8f0" }}>Supervision en Temps Réel</div>
      <div style={S.grid2}>
        {/* CPU Bar */}
        {[
          { label: "CPU", val: sys.cpu_percent, color: "#38bdf8", detail: `${sys.cpu_count} cœurs` },
          { label: "RAM", val: sys.ram_percent, color: "#a78bfa", detail: `${sys.ram_used_gb} / ${sys.ram_total_gb} GB` },
          { label: "Disque", val: sys.disk_percent, color: "#fb923c", detail: `${sys.disk_used_gb} / ${sys.disk_total_gb} GB` },
          { label: "Réseau (Out)", val: Math.min(100, Math.round(sys.net_sent_mb / 100)), color: "#22c55e", detail: `${sys.net_sent_mb} MB envoyés` },
        ].map(({ label, val, color, detail }) => (
          <div key={label} style={{ ...S.card }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8" }}>{label}</span>
              <span style={{ fontSize: 20, fontWeight: 800, color, fontFamily: "'JetBrains Mono', monospace" }}>{val}%</span>
            </div>
            <div style={{ height: 8, background: "#0a1628", borderRadius: 4, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${val}%`, background: `linear-gradient(90deg, ${color}88, ${color})`, borderRadius: 4, transition: "width 0.8s ease" }} />
            </div>
            <div style={{ fontSize: 11, color: "#475569", marginTop: 8 }}>{detail}</div>
          </div>
        ))}
      </div>

      {/* Services health table */}
      <div style={{ ...S.card }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 16, letterSpacing: "0.06em", textTransform: "uppercase" }}>État des Services</div>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #0f2342" }}>
              {["Service", "Statut", "Port", "Image", "Uptime", "Lien"].map(h => (
                <th key={h} style={{ textAlign: "left", padding: "8px 12px", color: "#475569", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {services.map((svc, i) => {
              const st = statusStyle(svc.status);
              return (
                <tr key={svc.name} style={{ borderBottom: "1px solid #0a1628", background: i % 2 === 0 ? "transparent" : "#080e1788" }}>
                  <td style={{ padding: "10px 12px", fontWeight: 600, color: "#e2e8f0", textTransform: "capitalize" }}>{svc.name}</td>
                  <td style={{ padding: "10px 12px" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ width: 6, height: 6, borderRadius: "50%", background: st.dot, animation: svc.status === "running" ? "pulse 2s infinite" : "none" }} />
                      <span style={{ color: st.text, fontSize: 11, fontWeight: 600, textTransform: "uppercase" }}>{svc.status}</span>
                    </span>
                  </td>
                  <td style={{ padding: "10px 12px", color: "#38bdf8", fontFamily: "'JetBrains Mono', monospace" }}>{svc.port}</td>
                  <td style={{ padding: "10px 12px", color: "#64748b", fontFamily: "'JetBrains Mono', monospace", fontSize: 11 }}>{svc.image}</td>
                  <td style={{ padding: "10px 12px", color: "#64748b", fontSize: 11 }}>{svc.uptime}</td>
                  <td style={{ padding: "10px 12px" }}><a href={svc.url} target="_blank" rel="noreferrer" style={{ fontSize: 11 }}>↗ Ouvrir</a></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderBackups = () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: "#e2e8f0" }}>Gestion des Sauvegardes</div>
      <div style={S.grid2}>
        <div style={{ ...S.card }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 16, textTransform: "uppercase", letterSpacing: "0.06em" }}>Lancer un Backup</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {["all", ...services.map(s => s.name)].map(svc => (
              <div key={svc} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "#080e17", borderRadius: 8 }}>
                <div>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", textTransform: "capitalize" }}>{svc === "all" ? "🗄️ Tous les services" : svc}</span>
                  {svc !== "all" && <div style={{ fontSize: 10, color: "#475569", marginTop: 2, fontFamily: "'JetBrains Mono', monospace" }}>/root/backups/{svc}_*.tar.gz</div>}
                </div>
                <button onClick={() => runBackup(svc)} disabled={!!loading[`backup_${svc}`]}
                  style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", background: "#22c55e22", border: "1px solid #22c55e44", borderRadius: 8, color: "#22c55e", cursor: "pointer", fontSize: 12, fontFamily: "inherit" }}>
                  <span className={loading[`backup_${svc}`] ? "spin" : ""}><Icon name="backup" size={12} /></span>
                  {loading[`backup_${svc}`] ? "En cours..." : "Backup"}
                </button>
              </div>
            ))}
          </div>
        </div>
        <div style={{ ...S.card }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 16, textTransform: "uppercase", letterSpacing: "0.06em" }}>Journal des Sauvegardes</div>
          <pre style={{ color: "#64748b", background: "#080e17", padding: 12, borderRadius: 8, maxHeight: 280, overflowY: "auto", fontSize: 11, lineHeight: 1.8 }}>
            {backups.log || "Aucun journal disponible"}
          </pre>
        </div>
      </div>
      <div style={{ ...S.card }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.06em" }}>Fichiers de Backup</div>
        <pre style={{ color: "#22c55e", background: "#080e17", padding: 14, borderRadius: 8, maxHeight: 200, overflowY: "auto" }}>
          {backups.files || "Répertoire vide"}
        </pre>
      </div>
    </div>
  );

  const renderLogs = () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: "#e2e8f0" }}>Logs & Alertes</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {services.map(svc => (
          <button key={svc.name} onClick={() => fetchLogs(svc.name)}
            style={{ padding: "7px 14px", background: selService === svc.name ? "#0f2342" : "#0a1628", border: `1px solid ${selService === svc.name ? "#38bdf8" : "#0f2342"}`, borderRadius: 8, color: selService === svc.name ? "#38bdf8" : "#64748b", cursor: "pointer", fontSize: 12, fontFamily: "inherit", textTransform: "capitalize" }}>
            {svc.name}
          </button>
        ))}
      </div>
      <div style={{ ...S.card }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontSize: 12, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em" }}>{selService ? `Logs – ${selService}` : "Logs Docker (tous les services)"}</span>
          <span style={{ fontSize: 10, color: "#475569" }}>Actualisation automatique toutes les 15s</span>
        </div>
        <pre style={{ color: "#94a3b8", background: "#080e17", padding: 16, borderRadius: 8, maxHeight: 420, overflowY: "auto", lineHeight: 1.8, fontSize: 11 }}>
          {logOutput || MOCK.logs.logs}
        </pre>
      </div>
      <div style={{ ...S.card }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 14, textTransform: "uppercase", letterSpacing: "0.06em" }}>Toutes les Alertes</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {(alerts.alerts || []).map((a, i) => {
            const col = { critical: "#ef4444", warning: "#f97316", ok: "#22c55e" }[a.level] || "#64748b";
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", background: col + "10", borderRadius: 8, border: `1px solid ${col}25` }}>
                <Icon name={a.level === "ok" ? "check" : "alert"} size={16} style={{ color: col }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, color: "#e2e8f0", fontWeight: 500 }}>{a.message}</div>
                  <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>Service : {a.service}</div>
                </div>
                <span style={{ fontSize: 10, fontWeight: 700, color: col, textTransform: "uppercase", background: col + "20", padding: "3px 8px", borderRadius: 6 }}>{a.level}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderSecrets = () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <div style={{ fontSize: 18, fontWeight: 700, color: "#e2e8f0" }}>Audit des Secrets</div>
        <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>Détection des credentials en clair dans les docker-compose.yml</div>
      </div>
      {secrets.total > 0 && (
        <div style={{ padding: "14px 18px", background: "#ef444415", border: "1px solid #ef444440", borderRadius: 10, display: "flex", gap: 12, alignItems: "center" }}>
          <Icon name="alert" size={20} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#ef4444" }}>{secrets.total} vulnérabilité(s) critique(s) détectée(s)</div>
            <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>Ces secrets doivent être migrés vers Ansible Vault ou HashiCorp Vault</div>
          </div>
        </div>
      )}
      {(secrets.issues || []).map((issue, i) => (
        <div key={i} style={{ ...S.card, borderLeft: "3px solid #ef4444" }} className="slide">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: "#e2e8f0", textTransform: "capitalize" }}>{issue.service}</span>
                <span style={{ fontSize: 10, fontWeight: 700, color: "#ef4444", background: "#ef444420", padding: "2px 8px", borderRadius: 6, textTransform: "uppercase" }}>{issue.severity}</span>
              </div>
              <div style={{ fontSize: 13, color: "#fca5a5", marginBottom: 8 }}>🔴 {issue.issue}</div>
              <div style={{ fontSize: 12, color: "#22c55e", background: "#22c55e10", padding: "8px 12px", borderRadius: 6 }}>✅ Recommandation : {issue.fix}</div>
            </div>
          </div>
        </div>
      ))}

      <div style={{ ...S.card }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 14, textTransform: "uppercase", letterSpacing: "0.06em" }}>Plan de correction – Ansible Vault</div>
        <pre style={{ color: "#22c55e", background: "#080e17", padding: 16, borderRadius: 8, lineHeight: 1.8, fontSize: 11 }}>{`# 1. Créer un vault Ansible
ansible-vault create group_vars/all/vault.yml

# 2. Stocker les secrets
vault_odoo_db_password: "$(openssl rand -base64 32)"
vault_n8n_jwt_secret: "$(openssl rand -base64 32)"
vault_n8n_encryption_key: "$(openssl rand -base64 32)"

# 3. Référencer dans docker-compose.yml via template
environment:
  POSTGRES_PASSWORD: "{{ vault_odoo_db_password }}"

# 4. Déployer avec Ansible
ansible-playbook deploy.yml --ask-vault-pass`}
        </pre>
      </div>
    </div>
  );

  const tabs = {
    dashboard: renderDashboard,
    deploy:    renderDeploy,
    monitor:   renderMonitor,
    backups:   renderBackups,
    logs:      renderLogs,
    secrets:   renderSecrets,
  };

  return (
    <>
      <style>{css}</style>
      <div style={S.shell}>
        {/* SIDEBAR */}
        <div style={S.sidebar}>
          <div style={S.logo}>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#38bdf8", fontFamily: "'JetBrains Mono', monospace", letterSpacing: "0.05em" }}>NAVITRENDS</div>
            <div style={{ fontSize: 10, color: "#334155", marginTop: 3, letterSpacing: "0.12em", textTransform: "uppercase" }}>CloudOps Platform</div>
          </div>
          <div style={S.nav}>
            <div style={{ fontSize: 9, color: "#1e3a5f", padding: "12px 20px 4px", letterSpacing: "0.12em", textTransform: "uppercase", fontWeight: 600 }}>Navigation</div>
            {navItem("dashboard", "dashboard", "Dashboard")}
            {navItem("deploy",    "server",    "Services",   services.filter(s => s.status !== "running").length)}
            {navItem("monitor",   "monitor",   "Supervision")}
            {navItem("backups",   "backup",    "Sauvegardes")}
            {navItem("logs",      "logs",      "Logs & Alertes", critCount)}
            {navItem("secrets",   "lock",      "Secrets", secrets.total)}
          </div>
          <div style={{ padding: "0 16px" }}>
            <div style={{ padding: "12px 14px", background: "#0a1628", borderRadius: 10, border: "1px solid #0f2342" }}>
              <div style={{ fontSize: 10, color: "#475569", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.08em" }}>Serveur</div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#22c55e", animation: "pulse 2s infinite" }} />
                <span style={{ fontSize: 11, color: "#38bdf8", fontFamily: "'JetBrains Mono', monospace" }}>vmi3024229</span>
              </div>
              <div style={{ fontSize: 10, color: "#334155", marginTop: 4 }}>173.249.20.244</div>
            </div>
          </div>
        </div>

        {/* MAIN */}
        <div style={S.main}>
          <div style={S.topbar}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#e2e8f0", textTransform: "capitalize" }}>
                {tab === "dashboard" ? "Vue d'ensemble" : tab === "deploy" ? "Gestion Services" : tab === "monitor" ? "Supervision" : tab === "backups" ? "Sauvegardes" : tab === "logs" ? "Logs & Alertes" : "Sécurité Secrets"}
              </div>
              <div style={{ fontSize: 11, color: "#334155", marginTop: 2 }}>
                {new Date().toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                {" · "}Dernière actualisation : {new Date(sys.timestamp || Date.now()).toLocaleTimeString("fr-FR")}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <div style={{ fontSize: 12, color: critCount > 0 ? "#ef4444" : "#22c55e", background: critCount > 0 ? "#ef444415" : "#22c55e15", padding: "6px 12px", borderRadius: 8, display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: critCount > 0 ? "#ef4444" : "#22c55e" }} />
                {critCount > 0 ? `${critCount} alerte(s) critique(s)` : "Système nominal"}
              </div>
              <div style={{ fontSize: 11, color: "#334155", padding: "6px 12px", background: "#0a1628", borderRadius: 8, fontFamily: "'JetBrains Mono', monospace" }}>
                CPU {sys.cpu_percent}% · RAM {sys.ram_percent}%
              </div>
            </div>
          </div>
          <div style={S.content}>
            {(tabs[tab] || tabs.dashboard)()}
          </div>
        </div>

        {/* TOAST */}
        {toast && (
          <div className="slide" style={{
            position: "fixed", bottom: 24, right: 24, zIndex: 999,
            padding: "12px 20px", borderRadius: 10, fontSize: 13, fontWeight: 600,
            background: toast.type === "success" ? "#22c55e" : toast.type === "error" ? "#ef4444" : "#38bdf8",
            color: "#fff", boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
            display: "flex", alignItems: "center", gap: 8,
          }}>
            <Icon name={toast.type === "success" ? "check" : "alert"} size={16} />
            {toast.msg}
          </div>
        )}
      </div>
    </>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(React.createElement(CloudOpsDashboard));

