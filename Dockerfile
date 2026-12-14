# JournalBot = OpenMausBot (Apache 2.0) + JournalBot name + core accounting module + sign-in gateway.
# Pinned to the OpenMausBot image used by the current JournalBot build.
ARG BASE_IMAGE=ghcr.io/milind-soni/openmausbot@sha256:f2a636dedd5208cdbae64eeb2d3f647886f69648a59050b4cd0743e9947ba501
FROM ${BASE_IMAGE}

USER root
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils tesseract-ocr tesseract-ocr-eng tesseract-ocr-chi-tra postgresql-client python3-minimal && rm -rf /var/lib/apt/lists/*
ARG ENGINES="@anthropic-ai/claude-code @openai/codex"
RUN if [ -n "$ENGINES" ]; then npm install -g $ENGINES; fi

COPY package.json package-lock.json /journalbot/
COPY whatsapp/package.json /journalbot/whatsapp/package.json
COPY branding/rebrand.mjs /journalbot/rebrand.mjs
RUN cd /journalbot && npm ci --omit=dev \
 && cd /journalbot/whatsapp && npm install --omit=dev \
 && node /journalbot/rebrand.mjs /app JournalBot \
 && mkdir -p /data/journalbot
COPY migrations /journalbot/migrations
COPY accounting /journalbot/accounting
COPY auth /journalbot/auth
COPY whatsapp /journalbot/whatsapp
COPY skills /journalbot/skills
COPY branding/start.sh /journalbot/start.sh
RUN chmod +x /journalbot/start.sh && chown -R maus:maus /journalbot /data/journalbot

USER maus
ENTRYPOINT ["/usr/bin/tini", "-s", "--", "/journalbot/start.sh"]
CMD ["node", "dist-server/server-launcher.js"]
