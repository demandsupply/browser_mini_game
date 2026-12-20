# Isolated environment for the autonomous run: Playwright browsers, Node, Claude Code, gh, shellcheck.
# The Playwright version MUST match @playwright/test in package.json (docs/PIANO.md F01).
ARG PLAYWRIGHT_VERSION=1.66.1
FROM mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble

ARG CLAUDE_CODE_VERSION=2.1.353
ARG DEBIAN_FRONTEND=noninteractive

USER root
RUN apt-get update \
 && apt-get install -y --no-install-recommends git curl ca-certificates gnupg shellcheck jq tini util-linux procps \
 && curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg -o /usr/share/keyrings/githubcli-archive-keyring.gpg \
 && chmod go+r /usr/share/keyrings/githubcli-archive-keyring.gpg \
 && echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" > /etc/apt/sources.list.d/github-cli.list \
 && apt-get update \
 && apt-get install -y --no-install-recommends gh \
 && rm -rf /var/lib/apt/lists/*

RUN npm install -g "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}" \
 && npm cache clean --force

# pwuser is the non-root user of the Playwright image. Claude Code refuses
# --dangerously-skip-permissions as root, and running as a normal user is safer anyway.
# BASH_*_TIMEOUT_MS: long enough for `npm run verify:full` (e2e on three browsers).
ENV DISABLE_AUTOUPDATER=1 \
    CLAUDE_CONFIG_DIR=/home/pwuser/.claude \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    TZ=Europe/Rome \
    BASH_DEFAULT_TIMEOUT_MS=1800000 \
    BASH_MAX_TIMEOUT_MS=7200000

# /workspace/node_modules must exist and belong to pwuser here: the named volume mounted on it
# copies this ownership the first time, otherwise it would be owned by root and npm ci would fail.
# The project folder is bind-mounted from the host with a different owner: trust it system-wide.
RUN git config --system --add safe.directory /workspace

RUN mkdir -p /workspace/node_modules /home/pwuser/.claude /home/pwuser/.config/gh \
 && chown -R pwuser:pwuser /workspace /home/pwuser

USER pwuser
WORKDIR /workspace
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["bash"]
