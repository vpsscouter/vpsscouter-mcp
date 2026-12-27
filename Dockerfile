# Build from the root of the public vpsscouter-mcp repository.
FROM node:24-alpine
WORKDIR /app
COPY mcp/package.json ./
COPY mcp/src ./src
COPY mcp/bin ./bin
USER node
ENTRYPOINT ["node", "bin/cli.mjs"]
