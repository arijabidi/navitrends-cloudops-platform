#!/bin/bash
set -euo pipefail

SCRIPT_VERSION="1.0.0"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
LOG_DIR="/var/log/navitrends"
LOG_FILE="${LOG_DIR}/provision_${TIMESTAMP}.log"
CLIENTS_DIR="/opt/navitrends/clients"
NETWORK_BASE="172.20"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
NC='\033[0m'

log() {
    local level="$1"
    local message="$2"
    local timestamp=$(date +"%Y-%m-%d %H:%M:%S")
    echo "[${timestamp}] [${level}] ${message}" >> "${LOG_FILE}"
    case "${level}" in
        INFO)  echo -e "${GREEN}[INFO]${NC}  ${message}" ;;
        WARN)  echo -e "${YELLOW}[WARN]${NC}  ${message}" ;;
        ERROR) echo -e "${RED}[ERROR]${NC} ${message}" ;;
        STEP)  echo -e "${CYAN}[STEP]${NC}  ${message}" ;;
        *)     echo -e "${WHITE}[LOG]${NC}   ${message}" ;;
    esac
}

banner() {
    echo -e "${BLUE}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║         NAVITRENDS — Provisionnement Client v${SCRIPT_VERSION}          ║"
    echo "║              Script de déploiement automatisé                ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

separator() {
    echo -e "${BLUE}──────────────────────────────────────────────────────────────${NC}"
}

check_root() {
    if [[ $EUID -ne 0 ]]; then
        log ERROR "Ce script doit être exécuté en tant que root ou avec sudo"
        exit 1
    fi
}

check_dependencies() {
    log STEP "Vérification des dépendances..."
    apt-get update -qq 2>/dev/null || true
    apt-get install -y curl openssl netcat-openbsd 2>/dev/null || true
    if ! command -v docker &>/dev/null; then
        curl -fsSL https://get.docker.com | sh
    fi
    log INFO "Dépendances OK"
}

timer_start() { TIMER_START=$(date +%s); }
timer_elapsed() {
    local end=$(date +%s)
    local elapsed=$((end - TIMER_START))
    echo "$((elapsed / 60))m $((elapsed % 60))s"
}
generate_password() { openssl rand -base64 16 | tr -dc 'a-zA-Z0-9' | head -c 16; }
get_next_network_id() { local used=$(ls "${CLIENTS_DIR}" 2>/dev/null | wc -l); echo $((used + 1)); }

collect_client_info() {
    separator
    echo -e "${WHITE}  INFORMATIONS CLIENT${NC}"
    separator

    while true; do
        read -p "  Nom du client (ex: acme-corp) : " CLIENT_NAME
        CLIENT_NAME=$(echo "${CLIENT_NAME}" | tr '[:upper:]' '[:lower:]' | tr ' ' '-' | tr -cd 'a-z0-9-')
        [[ -n "${CLIENT_NAME}" && ${#CLIENT_NAME} -ge 3 ]] && break
        echo -e "${RED}  Nom invalide. Minimum 3 caractères.${NC}"
    done

    if [[ -d "${CLIENTS_DIR}/${CLIENT_NAME}" ]]; then
        log WARN "Client '${CLIENT_NAME}' existe déjà !"
        read -p "  Écraser ? (oui/non) : " overwrite
        [[ "${overwrite}" != "oui" ]] && exit 0
    fi

    while true; do
        read -p "  Email du responsable : " CLIENT_EMAIL
        [[ "${CLIENT_EMAIL}" =~ ^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$ ]] && break
        echo -e "${RED}  Email invalide.${NC}"
    done

    read -p "  Domaine (ex: acme.navitrends.com) : " CLIENT_DOMAIN
    CLIENT_DOMAIN="${CLIENT_DOMAIN:-${CLIENT_NAME}.navitrends.local}"

    separator
    echo -e "${WHITE}  STACK APPLICATIVE${NC}"
    separator
    echo "  1) Odoo (ERP complet)"
    echo "  2) ERPNext"
    echo "  3) Mautic + n8n (Marketing)"
    echo "  4) Stack complète (Odoo + Mautic + n8n)"
    while true; do
        read -p "  Choisir [1-4] : " stack_choice
        case "${stack_choice}" in
            1) STACK="odoo";    break ;;
            2) STACK="erpnext"; break ;;
            3) STACK="mautic";  break ;;
            4) STACK="full";    break ;;
            *) echo -e "${RED}  Choix invalide.${NC}" ;;
        esac
    done

    read -p "  Port HTTP principal [8080] : " CLIENT_PORT
    CLIENT_PORT="${CLIENT_PORT:-8080}"

    echo "  Profil ressources : 1) Small  2) Medium  3) Large"
    read -p "  Profil [1-3] : " resource_choice
    case "${resource_choice}" in
        1) CPU_LIMIT="1.0"; MEM_LIMIT="1g" ;;
        2) CPU_LIMIT="2.0"; MEM_LIMIT="2g" ;;
        3) CPU_LIMIT="4.0"; MEM_LIMIT="4g" ;;
        *) CPU_LIMIT="1.0"; MEM_LIMIT="1g" ;;
    esac

    separator
    echo -e "${WHITE}  RECAPITULATIF${NC}"
    separator
    echo -e "  Client     : ${GREEN}${CLIENT_NAME}${NC}"
    echo -e "  Email      : ${GREEN}${CLIENT_EMAIL}${NC}"
    echo -e "  Domaine    : ${GREEN}${CLIENT_DOMAIN}${NC}"
    echo -e "  Stack      : ${GREEN}${STACK}${NC}"
    echo -e "  Port       : ${GREEN}${CLIENT_PORT}${NC}"
    echo -e "  Ressources : ${GREEN}${CPU_LIMIT} CPU / ${MEM_LIMIT} RAM${NC}"
    separator
    read -p "  Confirmer ? (oui/non) : " confirm
    [[ "${confirm}" != "oui" ]] && exit 0
}

init_environment() {
    log STEP "Etape 1/6 — Initialisation..."
    mkdir -p "${LOG_DIR}"
    mkdir -p "${CLIENTS_DIR}/${CLIENT_NAME}"/{config,data,logs,backups,ssl}
    DB_PASSWORD=$(generate_password)
    ADMIN_PASSWORD=$(generate_password)
    SECRET_KEY=$(generate_password)
    NETWORK_ID=$(get_next_network_id)
    NETWORK_SUBNET="${NETWORK_BASE}.${NETWORK_ID}.0/24"
    NETWORK_NAME="navitrends_${CLIENT_NAME}"
    cat > "${CLIENTS_DIR}/${CLIENT_NAME}/config/client.env" << EOF
CLIENT_NAME=${CLIENT_NAME}
CLIENT_EMAIL=${CLIENT_EMAIL}
CLIENT_DOMAIN=${CLIENT_DOMAIN}
CLIENT_PORT=${CLIENT_PORT}
STACK=${STACK}
DB_PASSWORD=${DB_PASSWORD}
ADMIN_PASSWORD=${ADMIN_PASSWORD}
SECRET_KEY=${SECRET_KEY}
NETWORK_NAME=${NETWORK_NAME}
NETWORK_SUBNET=${NETWORK_SUBNET}
CPU_LIMIT=${CPU_LIMIT}
MEM_LIMIT=${MEM_LIMIT}
CREATED_AT=$(date)
EOF
    chmod 600 "${CLIENTS_DIR}/${CLIENT_NAME}/config/client.env"
    log INFO "Environnement initialisé"
}

create_network() {
    log STEP "Etape 2/6 — Création du réseau Docker isolé..."
    docker network rm "${NETWORK_NAME}" 2>/dev/null || true
    docker network create \
        --driver bridge \
        --subnet "${NETWORK_SUBNET}" \
        --label "client=${CLIENT_NAME}" \
        "${NETWORK_NAME}"
    log INFO "Réseau : ${NETWORK_NAME} (${NETWORK_SUBNET})"
}

generate_compose() {
    log STEP "Etape 3/6 — Génération docker-compose.yml..."
    local file="${CLIENTS_DIR}/${CLIENT_NAME}/docker-compose.yml"
    cat > "${file}" << EOF
version: '3.8'
networks:
  ${NETWORK_NAME}:
    external: true
services:
  db_${CLIENT_NAME}:
    image: postgres:15-alpine
    container_name: navitrends_${CLIENT_NAME}_db
    restart: unless-stopped
    environment:
      POSTGRES_DB: odoo_${CLIENT_NAME}
      POSTGRES_USER: odoo
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - ${CLIENTS_DIR}/${CLIENT_NAME}/data/postgres:/var/lib/postgresql/data
    networks:
      - ${NETWORK_NAME}
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U odoo"]
      interval: 30s
      timeout: 10s
      retries: 3
  app_${CLIENT_NAME}:
    image: odoo:17
    container_name: navitrends_${CLIENT_NAME}_app
    restart: unless-stopped
    depends_on:
      db_${CLIENT_NAME}:
        condition: service_healthy
    environment:
      HOST: db_${CLIENT_NAME}
      USER: odoo
      PASSWORD: ${DB_PASSWORD}
    ports:
      - "${CLIENT_PORT}:8069"
    volumes:
      - ${CLIENTS_DIR}/${CLIENT_NAME}/data/odoo:/var/lib/odoo
    networks:
      - ${NETWORK_NAME}
    labels:
      - "client=${CLIENT_NAME}"
      - "managed-by=navitrends"
EOF
    log INFO "docker-compose.yml généré"
}

deploy_stack() {
    log STEP "Etape 4/6 — Déploiement de la stack..."
    cd "${CLIENTS_DIR}/${CLIENT_NAME}"
    docker compose up -d 2>&1 | tee -a "${LOG_FILE}"
    sleep 15
    log INFO "Stack démarrée"
}

health_checks() {
    log STEP "Etape 5/6 — Health checks..."
    local attempt=0
    while [[ ${attempt} -lt 12 ]]; do
        attempt=$((attempt + 1))
        log INFO "Tentative ${attempt}/12..."
        nc -zv localhost "${CLIENT_PORT}" 2>/dev/null && break || sleep 10
    done
    cd "${CLIENTS_DIR}/${CLIENT_NAME}"
    docker compose ps 2>&1 | tee -a "${LOG_FILE}"
}

generate_report() {
    log STEP "Etape 6/6 — Rapport final..."
    local elapsed=$(timer_elapsed)
    local report="${CLIENTS_DIR}/${CLIENT_NAME}/RAPPORT.txt"
    cat > "${report}" << EOF
╔══════════════════════════════════════════════════════╗
║      NAVITRENDS — Rapport de Provisionnement         ║
╚══════════════════════════════════════════════════════╝
Date          : $(date)
Durée         : ${elapsed}
Client        : ${CLIENT_NAME}
Email         : ${CLIENT_EMAIL}
Domaine       : ${CLIENT_DOMAIN}
Stack         : ${STACK}
URL           : http://$(hostname -I | awk '{print $1}'):${CLIENT_PORT}
Admin Pass    : ${ADMIN_PASSWORD}
DB Password   : ${DB_PASSWORD}
Réseau        : ${NETWORK_NAME} (${NETWORK_SUBNET})
Données       : ${CLIENTS_DIR}/${CLIENT_NAME}/data/
Log           : ${LOG_FILE}
──────────────────────────────────────────────────────
COMMANDES UTILES
Logs    : docker compose -f ${CLIENTS_DIR}/${CLIENT_NAME}/docker-compose.yml logs -f
Stop    : docker compose -f ${CLIENTS_DIR}/${CLIENT_NAME}/docker-compose.yml stop
Restart : docker compose -f ${CLIENTS_DIR}/${CLIENT_NAME}/docker-compose.yml restart
Delete  : docker compose -f ${CLIENTS_DIR}/${CLIENT_NAME}/docker-compose.yml down -v
EOF
    chmod 600 "${report}"
    separator
    echo -e "${GREEN}"
    cat "${report}"
    echo -e "${NC}"
    separator
}

cleanup_on_error() {
    local exit_code=$?
    [[ ${exit_code} -ne 0 ]] && log ERROR "Échec (code: ${exit_code}) — Log : ${LOG_FILE}"
}

trap cleanup_on_error EXIT

main() {
    banner
    check_root
    mkdir -p "${LOG_DIR}"
    log INFO "Démarrage provisionnement v${SCRIPT_VERSION}"
    timer_start
    check_dependencies
    collect_client_info
    init_environment
    create_network
    generate_compose
    deploy_stack
    health_checks
    generate_report
    echo -e "\n${GREEN}Client '${CLIENT_NAME}' provisionné en $(timer_elapsed) !${NC}\n"
}

main "$@"
