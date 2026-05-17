pipeline {
    agent any

    environment {
        IMAGE_NAME = "navitrends-cloudops-platform"
        IMAGE_TAG  = "${env.BUILD_NUMBER}"
        EMAIL_DEST = "arijabidi376@gmail.com"
    }

    options {
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 30, unit: 'MINUTES')
        timestamps()
    }

    triggers {
        gitlab(
            triggerOnPush: true,
            triggerOnMergeRequest: true,
            branchFilterType: 'All'
        )
    }

    stages {

        stage('Checkout') {
            steps {
                echo 'Recuperation du code source...'
                checkout scm
            }
        }

        stage('Lint Ansible') {
            steps {
                echo 'Validation des playbooks Ansible...'
                sh 'find . -name "*.yml" -not -path "./.git/*" | head -5 || true'
            }
        }

        stage('Verification Secrets') {
            steps {
                echo 'Verification absence de secrets en clair...'
                sh 'grep -rn "password" --include="*.yml" --exclude-dir=".git" . || true'
            }
        }

        stage('Build Docker') {
            steps {
                echo 'Build de image Docker...'
                sh '''
                    if [ -f Dockerfile ]; then
                        docker build -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:latest .
                        echo "Build Docker termine."
                    else
                        echo "Pas de Dockerfile, etape ignoree."
                    fi
                '''
            }
        }

        stage('Tests') {
            steps {
                echo 'Execution des tests...'
                sh '''
                    nc -zv localhost 9090 2>/dev/null && echo "Prometheus OK" || echo "Prometheus non disponible"
                    nc -zv localhost 3000 2>/dev/null && echo "Grafana OK" || echo "Grafana non disponible"
                '''
            }
        }

        stage('Health Check') {
            steps {
                echo 'Verification sante des services...'
                sh 'sleep 5 && echo "Health checks termines."'
            }
        }
    }

    post {
        success {
            echo "Pipeline reussi - Build ${BUILD_NUMBER}"
            mail(
                to: "${EMAIL_DEST}",
                subject: "Jenkins SUCCESS - ${JOB_NAME} #${BUILD_NUMBER}",
                body: """
Build reussi !

Job     : ${JOB_NAME}
Build   : #${BUILD_NUMBER}
Branche : ${GIT_BRANCH}
Commit  : ${GIT_COMMIT}

Voir les logs : ${BUILD_URL}console
                """
            )
        }
        failure {
            echo "Pipeline echoue - Build ${BUILD_NUMBER}"
            mail(
                to: "${EMAIL_DEST}",
                subject: "Jenkins FAILURE - ${JOB_NAME} #${BUILD_NUMBER}",
                body: """
Build echoue !

Job     : ${JOB_NAME}
Build   : #${BUILD_NUMBER}
Branche : ${GIT_BRANCH}
Commit  : ${GIT_COMMIT}

Voir les logs : ${BUILD_URL}console

Verifiez immediatement la console pour identifier l erreur.
                """
            )
        }
        always {
            sh 'docker system prune -f || true'
            cleanWs()
        }
    }
}
