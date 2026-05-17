pipeline {
    agent any

    environment {
        REGISTRY         = "registry.navitrends.local"
        IMAGE_NAME       = "navitrends-cloudops-platform"
        IMAGE_TAG        = "${env.BUILD_NUMBER}"
        REGISTRY_CREDS   = credentials('docker-registry-creds')
        ANSIBLE_VAULT_PW = credentials('ansible-vault-password')
        SSH_DEPLOY_KEY   = credentials('deploy-ssh-key')
        SLACK_CHANNEL    = "#devops-alerts"
    }

    options {
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 30, unit: 'MINUTES')
        timestamps()
    }

    stages {

        stage('Checkout') {
            steps {
                echo '📥 Récupération du code source...'
                checkout scm
            }
        }

        stage('Lint & Validation') {
            parallel {
                stage('Lint Ansible') {
                    steps {
                        echo '🔍 Validation des playbooks Ansible...'
                        sh '''
                            if command -v ansible-lint &> /dev/null; then
                                ansible-lint ansible/ --profile=production || true
                            else
                                find ansible/ -name "*.yml" -exec ansible-playbook --syntax-check {} \\; || true
                            fi
                        '''
                    }
                }
                stage('Lint Docker') {
                    steps {
                        echo '🐳 Validation des Dockerfiles...'
                        sh '''
                            if command -v hadolint &> /dev/null; then
                                find . -name "Dockerfile*" -exec hadolint {} \\; || true
                            else
                                echo "hadolint non installé, étape ignorée."
                            fi
                        '''
                    }
                }
                stage('Vérification Secrets') {
                    steps {
                        echo '🔐 Vérification absence de secrets en clair...'
                        sh '''
                            ! grep -rE "(password|secret|api_key)\s*=\s*['"'"'][^'"'"'\"]{4,}" \
                                --include="*.yml" --include="*.yaml" --include="*.env" \
                                --exclude-dir=".git" . || true
                        '''
                    }
                }
            }
        }

        stage('Build Docker') {
            when { anyOf { branch 'main'; branch 'develop'; changeRequest() } }
            steps {
                echo "🏗️  Build de l'image Docker..."
                sh '''
                    if [ -f Dockerfile ]; then
                        docker build \
                            --label "build=${BUILD_NUMBER}" \
                            --label "commit=${GIT_COMMIT}" \
                            -t ${REGISTRY}/${IMAGE_NAME}:${IMAGE_TAG} \
                            -t ${REGISTRY}/${IMAGE_NAME}:latest .
                    else
                        echo "Pas de Dockerfile trouvé, étape ignorée."
                    fi
                '''
            }
        }

        stage('Tests') {
            parallel {
                stage('Tests Ansible Dry Run') {
                    steps {
                        echo '🧪 Simulation des playbooks Ansible...'
                        sh '''
                            if [ -f ansible/site.yml ]; then
                                echo "${ANSIBLE_VAULT_PW}" > /tmp/vault_pass
                                ansible-playbook ansible/site.yml \
                                    --check \
                                    --vault-password-file /tmp/vault_pass \
                                    -i ansible/inventories/staging/ \
                                    -e "image_tag=${IMAGE_TAG}" || true
                                rm -f /tmp/vault_pass
                            else
                                echo "Pas de playbook principal trouvé, étape ignorée."
                            fi
                        '''
                    }
                }
                stage('Tests Connectivité') {
                    steps {
                        echo '📡 Vérification connectivité services...'
                        sh '''
                            for service in prometheus:9090 grafana:3000; do
                                host=$(echo $service | cut -d: -f1)
                                port=$(echo $service | cut -d: -f2)
                                nc -zv $host $port 2>/dev/null && echo "✅ $host OK" || echo "⚠️  $host inaccessible"
                            done || true
                        '''
                    }
                }
            }
        }

        stage('Push Docker Registry') {
            when { branch 'main' }
            steps {
                echo "📤 Push vers le registre privé..."
                sh '''
                    if [ -f Dockerfile ]; then
                        echo "${REGISTRY_CREDS_PSW}" | docker login ${REGISTRY} \
                            -u "${REGISTRY_CREDS_USR}" --password-stdin
                        docker push ${REGISTRY}/${IMAGE_NAME}:${IMAGE_TAG}
                        docker push ${REGISTRY}/${IMAGE_NAME}:latest
                        docker logout ${REGISTRY}
                    else
                        echo "Pas de Dockerfile, push ignoré."
                    fi
                '''
            }
        }

        stage('Déploiement Staging') {
            when { branch 'develop' }
            steps {
                echo '🚀 Déploiement staging via Ansible...'
                sh '''
                    echo "${ANSIBLE_VAULT_PW}" > /tmp/vault_pass
                    ansible-playbook ansible/deploy.yml \
                        --vault-password-file /tmp/vault_pass \
                        -i ansible/inventories/staging/ \
                        -e "image_tag=${IMAGE_TAG}" \
                        -e "env=staging"
                    rm -f /tmp/vault_pass
                '''
            }
        }

        stage('Déploiement Production') {
            when { branch 'main' }
            input {
                message "⚠️  Confirmer le déploiement en PRODUCTION ?"
                ok "Déployer"
                submitter "admin,devops"
            }
            steps {
                echo '🚀 Déploiement production via Ansible...'
                sh '''
                    echo "${ANSIBLE_VAULT_PW}" > /tmp/vault_pass
                    ansible-playbook ansible/deploy.yml \
                        --vault-password-file /tmp/vault_pass \
                        -i ansible/inventories/production/ \
                        -e "image_tag=${IMAGE_TAG}" \
                        -e "env=production"
                    rm -f /tmp/vault_pass
                '''
            }
        }

        stage('Health Check') {
            when { anyOf { branch 'main'; branch 'develop' } }
            steps {
                echo '✅ Vérification santé des services...'
                sh '''
                    sleep 15
                    echo "Health checks à configurer selon vos services."
                '''
            }
        }
    }

    post {
        success {
            echo "✅ Pipeline réussi — Build #${BUILD_NUMBER}"
        }
        failure {
            echo "❌ Pipeline échoué — Build #${BUILD_NUMBER}"
            emailext(
                subject: "❌ Jenkins — ${JOB_NAME} #${BUILD_NUMBER} ÉCHOUÉ",
                body: "<h3>Build échoué</h3><p><b>Job:</b> ${JOB_NAME}</p><p><b>Build:</b> #${BUILD_NUMBER}</p><p><b>Branche:</b> ${GIT_BRANCH}</p><p><a href='${BUILD_URL}console'>Voir les logs</a></p>",
                mimeType: 'text/html',
                recipientProviders: [[$class: 'DevelopersRecipientProvider']]
            )
        }
        always {
            sh 'docker system prune -f --filter "until=24h" || true'
            cleanWs()
        }
    }
}
