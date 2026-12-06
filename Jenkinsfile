// Declarative pipeline matching the stages shown in the simulated Jenkins panel (engineering-demo.html).
// Reference only: deploy stages are placeholders (echo) and nothing here deploys anywhere.
pipeline {
  agent any
  options { timestamps(); disableConcurrentBuilds() }
  stages {
    stage('Build') {
      steps { sh 'npm ci && npm run lint && npm run test:unit && npm run build' }
    }
    stage('Archive') {
      parallel {
        stage('API') { steps { archiveArtifacts artifacts: 'public/data/*.json', fingerprint: true } }
        stage('UI')  { steps { archiveArtifacts artifacts: 'dist/**', fingerprint: true } }
      }
    }
    stage('Staging Setup') {
      parallel {
        stage('API')      { steps { echo 'provision staging API (placeholder)' } }
        stage('Database') { steps { echo 'load synthetic seed data (placeholder)' } }
        stage('UI')       { steps { echo 'prepare static host (placeholder)' } }
      }
    }
    stage('Staging Deploy') { steps { echo 'deploy to staging (placeholder)' } }
    stage('UAT Tests')      { steps { sh 'npm run test:e2e' } }
    stage('Production Setup') {
      parallel {
        stage('API')      { steps { echo 'prepare production slot (placeholder)' } }
        stage('Database') { steps { echo 'migration dry-run (placeholder)' } }
        stage('UI')       { steps { echo 'prepare CDN origin (placeholder)' } }
      }
    }
    stage('Production Deploy Approval') {
      steps { timeout(time: 1, unit: 'DAYS') { input message: 'Deploy build to PRODUCTION?', submitter: 'release-manager' } }
    }
    stage('Production Deploy') { steps { echo 'deploy to production (placeholder)' } }
  }
}
