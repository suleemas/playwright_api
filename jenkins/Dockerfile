FROM jenkins/jenkins:lts-jdk17

USER root

# API tests do not need Playwright browsers, but do need Node, npm and Git.
RUN apt-get update \
    && apt-get install -y --no-install-recommends git nodejs npm \
    && rm -rf /var/lib/apt/lists/*

USER jenkins
