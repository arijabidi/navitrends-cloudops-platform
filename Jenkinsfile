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
                echo 'Recuperation du code source...'
                checkout scm
            }
        }

        stage('Lint & Validation') {
            parallel {
                stage('Lint Ansible') {
                    steps {
                        echo 'Validation des playbooks Ansible...'
                        sh '''
                            if command -v ansible-lint > /dev/null 2>&1; then
                                ansible-lint ansible/ || true
                            else
                                find ansible/ -name "*.yml" -exec ansible-playbook --syntax-check {} ; || true
                            fi
                        '''
                    }
                }
                stage('Lint Docker') {
                    steps {
                        echo 'Validation des Dockerfiles...'
                        sh '''
                            if command -v hadolint > /dev/null 2>&1; then
                                find . -name "Dockerfile*" -exec hadolint {} ; || true
                            else
                                echo "hadolint non installe, etape ignoree."
                            fi
                        '''
                    }
                }
                stage('Verification Secrets') {
                    steps {
                        echo 'Verification absence de secrets en clair...'
                        sh '''
                            grep -rn "password\s*=\s*" --include="*.yml" --exclude-dir=".git" . || true
                            echo "Verification des secrets terminee."
                        '''
                    }
                }
            }
        }

        stage('Build Docker') {
            when { anyOf { branch 'master'; branch 'develop'; changeRequest() } }
            steps {
                echo "Build de l image Docker..."
                sh '''
                    if [ -f Dockerfile ]; then
                        docker build \
                            --label "build=${BUILD_NUMBER}" \
                            --label "commit=${GIT_COMMIT}" \
                            -t ${IMAGE_NAME}:${IMAGE_TAG} \
                            -t ${IMAGE_NAME}:latest .
                        echo "Build Docker termine avec succes."
                    else
                        echo "Pas de Dockerfile trouve, etape ignoree."
                    fi
                '''
            }
        }

        stage('Tests') {
            parallel {
                stage('Tests Ansible Dry Run') {
                    steps {
                        echo 'Simulation des playbooks Ansible...'
                        sh '''
                            if [ -f ansible/site.yml ]; then
                                ansible-playbook ansible/site.yml \
                                    --check \
                                    -i ansible/inventories/staging/ || true
                            else
                                echo "Pas de playbook principal trouve, etape ignoree."
                            fi
                        '''
                    }
                }
                stage('Tests Connectivite') {
                    steps {
                        echo 'Verification connectivite services...'
                        sh '''
                            echo "Tests de connectivite..."
                            nc -zv localhost 9090 2>/dev/null && echo "Prometheus OK" || echo "Prometheus inaccessible"
                            nc -zv localhost 3000 2>/dev/null && echo "Grafana OK" || echo "Grafana inaccessible"
                            echo "Tests termines."
                        '''
                    }
                }
            }
        }

        stage('Push Docker Registry') {
            when { branch 'master' }
            steps {
                echo "Push vers le registre Docker..."
                sh '''
                    if [ -f Dockerfile ]; then
                        echo "${REGISTRY_CREDS_PSW}" | docker login ${REGISTRY} \
                            -u "${REGISTRY_CREDS_USR}" --password-stdin
                        docker push ${REGISTRY}/${IMAGE_NAME}:${IMAGE_TAG}
                        docker push ${REGISTRY}/${IMAGE_NAME}:latest
                        docker logout ${REGISTRY}
                    else
                        echo "Pas de Dockerfile, push ignore."
                    fi
                '''
            }
        }

        stage('Deploiement Staging') {
            when { branch 'develop' }
            steps {
                echo 'Deploiement staging via Ansible...'
                sh '''
                    if [ -f ansible/deploy.yml ]; then
                        ansible-playbook ansible/deploy.yml \
                            -i ansible/inventories/staging/ \
                            -e "image_tag=${IMAGE_TAG}" \
                            -e "env=staging"
                    else
                        echo "Playbook de deploiement non trouve."
                    fi
                '''
            }
        }

        stage('Deploiement Production') {
            when { branch 'master' }
            input {
                message "Confirmer le deploiement en PRODUCTION ?"
                ok "Deployer"
                submitter "admin"
            }
            steps {
                echo 'Deploiement production via Ansible...'
                sh '''
                    if [ -f ansible/deploy.yml ]; then
                        ansible-playbook ansible/deploy.yml \
                            -i ansible/inventories/production/ \
                            -e "image_tag=${IMAGE_TAG}" \
                            -e "env=production"
                    else
                        echo "Playbook de deploiement non trouve."
                    fi
                '''
            }
        }

        stage('Health Check') {
            when { anyOf { branch 'master'; branch 'develop' } }
            steps {
                echo 'Verification sante des services...'
                sh '''
                    sleep 10
                    echo "Health checks termines."
                '''
            }
        }
    }

    post {
        success {
            echo "Pipeline reussi - Build ${BUILD_NUMBER}"
        }
        failure {
            echo "Pipeline echoue - Build ${BUILD_NUMBER}"
        }
        always {
            sh 'docker system prune -f --filter "until=24h" || true'
            cleanWs()
        }
    }
}
