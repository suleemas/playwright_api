pipeline {
  agent none

  options {
    skipDefaultCheckout(true)
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20', artifactNumToKeepStr: '10'))
  }

  triggers {
    pollSCM('H/2 * * * *')
  }

  parameters {
    booleanParam(name: 'RUN_SSO_DEV', defaultValue: true, description: 'Run SSO tests against Dev.')
    booleanParam(name: 'RUN_SSO_UAT', defaultValue: true, description: 'Run SSO tests against UAT.')
    booleanParam(name: 'RUN_USO_DEV', defaultValue: true, description: 'Run USO tests against Dev.')
    booleanParam(name: 'RUN_USO_UAT', defaultValue: true, description: 'Run USO tests against UAT.')
  }

  stages {
    stage('Dev') {
      agent { label 'built-in' }
      options { timeout(time: 10, unit: 'MINUTES') }
      stages {
        stage('Dev Checkout and install') {
          steps {
            deleteDir()
            checkout scm
            sh label: 'Install dependencies', script: 'npm ci --no-audit --fund=false'
            sh label: 'Initialize suite status', script: "mkdir -p promotion && printf 'skipped' > promotion/sso-dev-status && printf 'skipped' > promotion/uso-dev-status"
          }
        }

        stage('Run Dev API tests') {
          parallel {
            stage('SSO Dev') {
              steps {
                script {
                  if (params.RUN_SSO_DEV) {
                    catchError(buildResult: 'SUCCESS', stageResult: 'FAILURE') {
                      def exitCode = sh(
                        label: 'Run SSO on DEV',
                        returnStatus: true,
                        script: 'env -u NO_COLOR CI=true TEST_SUITE=sso env=dev npm run test:playwright:sso',
                      )
                      writeFile file: 'promotion/sso-dev-status', text: exitCode == 0 ? 'passed' : 'failed'
                      if (exitCode != 0) {
                        error('SSO Dev tests failed')
                      }
                    }
                  } else {
                    echo 'SSO Dev tests are disabled.'
                  }
                  stash name: 'sso-dev-status', includes: 'promotion/sso-dev-status', allowEmpty: false
                }
              }
              post {
                always {
                  junit allowEmptyResults: true, testResults: 'test-results/sso-dev/junit.xml'
                  archiveArtifacts allowEmptyArchive: true, artifacts: 'test-results/sso-dev/**, playwright-report/sso-dev/**'
                  publishHTML(target: [
                    allowMissing: true,
                    alwaysLinkToLastBuild: false,
                    keepAll: true,
                    reportDir: 'playwright-report/sso-dev',
                    reportFiles: 'index.html',
                    reportName: 'Playwright SSO DEV',
                  ])
                }
              }
            }

            stage('USO Dev') {
              steps {
                script {
                  if (params.RUN_USO_DEV) {
                    catchError(buildResult: 'SUCCESS', stageResult: 'FAILURE') {
                      def exitCode = sh(
                        label: 'Run USO on DEV',
                        returnStatus: true,
                        script: 'env -u NO_COLOR CI=true TEST_SUITE=uso env=dev npm run test:playwright:uso',
                      )
                      writeFile file: 'promotion/uso-dev-status', text: exitCode == 0 ? 'passed' : 'failed'
                      if (exitCode != 0) {
                        error('USO Dev tests failed')
                      }
                    }
                  } else {
                    echo 'USO Dev tests are disabled.'
                  }
                  stash name: 'uso-dev-status', includes: 'promotion/uso-dev-status', allowEmpty: false
                }
              }
              post {
                always {
                  junit allowEmptyResults: true, testResults: 'test-results/uso-dev/junit.xml'
                  archiveArtifacts allowEmptyArchive: true, artifacts: 'test-results/uso-dev/**, playwright-report/uso-dev/**'
                  publishHTML(target: [
                    allowMissing: true,
                    alwaysLinkToLastBuild: false,
                    keepAll: true,
                    reportDir: 'playwright-report/uso-dev',
                    reportFiles: 'index.html',
                    reportName: 'Playwright USO DEV',
                  ])
                }
              }
            }
          }
        }
      }
    }

    stage('UAT') {
      agent { label 'built-in' }
      options { timeout(time: 10, unit: 'MINUTES') }
      stages {
        stage('UAT Checkout and install') {
          steps {
            deleteDir()
            checkout scm
            sh label: 'Install dependencies', script: 'npm ci --no-audit --fund=false'
            unstash 'sso-dev-status'
            unstash 'uso-dev-status'
            script {
              env.SSO_DEV_PASSED = readFile('promotion/sso-dev-status').trim() == 'passed' ? 'true' : 'false'
              env.USO_DEV_PASSED = readFile('promotion/uso-dev-status').trim() == 'passed' ? 'true' : 'false'
            }
          }
        }

        stage('Run UAT API tests') {
          parallel {
            stage('SSO UAT') {
              when { expression { params.RUN_SSO_UAT && env.SSO_DEV_PASSED == 'true' } }
              steps {
                sh(
                  label: 'Run SSO on UAT',
                  script: 'env -u NO_COLOR CI=true TEST_SUITE=sso env=uat npm run test:playwright:sso',
                )
              }
              post {
                always {
                  junit allowEmptyResults: true, testResults: 'test-results/sso-uat/junit.xml'
                  archiveArtifacts allowEmptyArchive: true, artifacts: 'test-results/sso-uat/**, playwright-report/sso-uat/**'
                  publishHTML(target: [
                    allowMissing: true,
                    alwaysLinkToLastBuild: false,
                    keepAll: true,
                    reportDir: 'playwright-report/sso-uat',
                    reportFiles: 'index.html',
                    reportName: 'Playwright SSO UAT',
                  ])
                }
              }
            }

            stage('USO UAT') {
              when { expression { params.RUN_USO_UAT && env.USO_DEV_PASSED == 'true' } }
              steps {
                sh(
                  label: 'Run USO on UAT',
                  script: 'env -u NO_COLOR CI=true TEST_SUITE=uso env=uat npm run test:playwright:uso',
                )
              }
              post {
                always {
                  junit allowEmptyResults: true, testResults: 'test-results/uso-uat/junit.xml'
                  archiveArtifacts allowEmptyArchive: true, artifacts: 'test-results/uso-uat/**, playwright-report/uso-uat/**'
                  publishHTML(target: [
                    allowMissing: true,
                    alwaysLinkToLastBuild: false,
                    keepAll: true,
                    reportDir: 'playwright-report/uso-uat',
                    reportFiles: 'index.html',
                    reportName: 'Playwright USO UAT',
                  ])
                }
              }
            }
          }
        }
      }
      post {
        always {
          script {
            def ssoDevFailed = readFile('promotion/sso-dev-status').trim() == 'failed'
            def usoDevFailed = readFile('promotion/uso-dev-status').trim() == 'failed'
            if (ssoDevFailed || usoDevFailed) {
              currentBuild.result = 'FAILURE'
            }
          }
        }
      }
    }
  }
}
