#!/usr/bin/env bash
# Host-side helper (Linux, macOS, or Git Bash on Windows with Docker Desktop).
# Builds the image and runs the autonomous loop in a container that mounts ONLY the project folder.
# Credentials and node_modules live in named Docker volumes, never in host folders.
#
# Usage: scripts/avvia-container.sh <comando>
#   build     build the image
#   shell     open an interactive shell in the container (first-time logins: claude, gh)
#   avvia     start the autonomous run in the background (restarts automatically after a reboot)
#   prova     run the dry-run inside the container
#   log       follow the run log
#   guarda    follow live what Claude and its subagents are doing (--tutto: replay the last 30 min)
#   stato     print the current state
#   ferma     stop gracefully at the end of the current step (creates .autonomo/STOP)
#   riprendi  remove .autonomo/STOP and start again
set -Eeuo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
PROJECT_DIR="$(pwd)"
IMAGE="sono-ancora-qui-agent"
NAME="sono-ancora-qui-autonomo"
HOME_VOLUME="sono-ancora-qui-home"
MODULES_VOLUME="sono-ancora-qui-node-modules"

# Git Bash on Windows rewrites paths like /workspace: disable that.
export MSYS_NO_PATHCONV=1
if command -v cygpath >/dev/null 2>&1; then
  PROJECT_DIR="$(cygpath -w "$PROJECT_DIR")"
fi

run_args=(
  --volume "${PROJECT_DIR}:/workspace"
  --volume "${HOME_VOLUME}:/home/pwuser"
  --volume "${MODULES_VOLUME}:/workspace/node_modules"
  --workdir /workspace
  --ipc=host
)

case "${1:-}" in
  build)
    docker build -t "$IMAGE" -f docker/Dockerfile docker
    ;;
  shell)
    docker run --rm -it "${run_args[@]}" "$IMAGE" bash
    ;;
  avvia)
    rm -f .autonomo/STOP
    if grep -qx "$NAME" <<< "$(docker ps -a --format '{{.Names}}')"; then
      docker rm -f "$NAME" >/dev/null
    fi
    docker run -d --name "$NAME" --restart unless-stopped "${run_args[@]}" "$IMAGE" \
      bash -lc 'bash scripts/run-autonomo.sh --resta-attivo'
    echo "Avviato. Segui con: scripts/avvia-container.sh log"
    ;;
  prova)
    docker run --rm "${run_args[@]}" "$IMAGE" bash -lc 'bash scripts/run-autonomo.sh --dry-run --simula-limite --giri 30 && shellcheck scripts/*.sh'
    ;;
  guarda)
    shift
    docker exec -it "$NAME" node scripts/guarda.mjs "$@"
    ;;
  log)
    docker logs -f "$NAME"
    ;;
  stato)
    node scripts/stato.mjs get
    ;;
  ferma)
    touch .autonomo/STOP
    echo "Lo script si fermerà alla fine del giro in corso (o subito, se sta aspettando)."
    ;;
  riprendi)
    rm -f .autonomo/STOP
    docker restart "$NAME" >/dev/null 2>&1 || "$0" avvia
    ;;
  *)
    sed -n '2,15p' "$0"
    exit 2
    ;;
esac
