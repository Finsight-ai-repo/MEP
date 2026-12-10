---
globs: backend/**/*.{ts,json,sql}
description: Apply when creating or modifying backend code for the Smart
  Facility Daily Operations Dashboard.
alwaysApply: false
---

Build the backend with Node.js, TypeScript, Express.js, PostgreSQL using pg connection pooling and parameterized SQL, Socket.IO for live updates, Winston for logging, Helmet for HTTP security headers, CORS for browser access, and dotenv for environment variables. Develop and run locally first; do not add Docker or deployment configuration unless explicitly requested.