# Use Microsoft's official Playwright image to ensure Chromium runs perfectly headless in AWS ECS Fargate
FROM mcr.microsoft.com/playwright:v1.40.0-jammy

WORKDIR /app

# Copy the workspace configuration
COPY package.json package-lock.json* ./

# Copy only the server package (we don't need the client in the backend container)
COPY packages/server ./packages/server/

# Install dependencies (NPM workspaces will automatically handle the server dependencies)
RUN npm install

# Build the server TypeScript code
RUN npm run build -w packages/server

# Expose the API port (ALB will route traffic here)
EXPOSE 4000

# Set environment to production
ENV NODE_ENV=production

# By default, start the API Server.
# In AWS ECS, we will override this CMD for the Worker service to run: ["npm", "run", "start:worker", "-w", "packages/server"]
CMD ["npm", "run", "start", "-w", "packages/server"]
