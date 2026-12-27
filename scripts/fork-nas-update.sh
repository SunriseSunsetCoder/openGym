#!/bin/sh
# Fork: monthly update for the Synology. Run as root from DSM Task Scheduler:
#   sh /volume1/docker/opengym/scripts/fork-nas-update.sh
# Pulls this fork and rebuilds openGym, pulls openNutrition's published images, restarts both,
# and clears old images. Output goes to /volume1/docker/fork-update.log.
LOG=/volume1/docker/fork-update.log
exec >>"$LOG" 2>&1
echo "=== $(date) ==="
set -e
cd /volume1/docker/opengym
docker run --rm -v /volume1/docker/opengym:/git -w /git alpine/git pull --ff-only
docker compose build
docker compose up -d
if [ -d /volume1/docker/opennutrition ]; then
  cd /volume1/docker/opennutrition
  # the openNutrition fork (FatSecret search): its own code and images when it is set up
  if [ -f docker-compose.fork.yml ]; then
    docker run --rm -v /volume1/docker/opennutrition:/git -w /git alpine/git pull --ff-only
    docker compose -f docker-compose.yml -f docker-compose.fork.yml pull app db
    docker compose -f docker-compose.yml -f docker-compose.fork.yml up -d --no-build
  else
    docker compose pull app db
    docker compose up -d --no-build
  fi
fi
docker image prune -f
echo "done"
