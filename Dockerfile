# Образ для self-hosted развёртывания: stdio-MCP апстрима, обёрнутый mcp-proxy
# в streamable-HTTP на :8080/mcp — тот же паттерн, что у telegram-mcp-proxy
# в этом парке, поэтому OAuth-gateway говорит с ним без изменений.
#
# Апстримный Dockerfile содержал неразрешённый merge-конфликт
# (<<<<<<< smithery/config-3rw6 ... >>>>>>> main) и не собирался вовсе.
FROM node:22-slim

ENV NODE_ENV=production \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# mcp-proxy ставится в venv: в Debian 12 системный pip помечен
# externally-managed и отказывается писать в site-packages.
#
# mcp пиньтся жёстко: свежие версии SDK убрали request_ctx из
# mcp.server.lowlevel.server, и mcp-proxy 0.12.0 падает с ImportError
# ещё на импорте. 1.29.1 — версия из живого telegram-mcp-proxy в этом
# парке, то есть пара проверена работой, а не подобрана.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && python3 -m venv /opt/mcp-proxy \
 && /opt/mcp-proxy/bin/pip install --no-cache-dir --upgrade pip \
 && /opt/mcp-proxy/bin/pip install --no-cache-dir 'mcp==1.29.1' 'mcp-proxy==0.12.0'

ENV PATH="/opt/mcp-proxy/bin:${PATH}"

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

# Токены OAuth ложатся в $HOME/.config/google-apps-script-mcp/tokens.json,
# каталог монтируется томом — иначе refresh token теряется при пересоздании.
RUN useradd --create-home --shell /bin/bash app \
 && mkdir -p /home/app/.config/google-apps-script-mcp \
 && chown -R app:app /app /home/app

USER app
ENV HOME=/home/app

EXPOSE 8080

CMD ["sh","-c","exec mcp-proxy --host 0.0.0.0 --port 8080 --pass-environment -- node stdio-entry.js"]
