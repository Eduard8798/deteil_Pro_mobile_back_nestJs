DetailPro — backend repository
Apply the shared instructions in ../AGENTS.md if present and not already loaded. Shared task documentation is under ../docs/. If this repository is checked out independently, use these local rules and the available task requirements.
Stack
- NestJS, TypeScript, PostgreSQL.
- Sequelize, JWT authentication and Docker Compose where already configured.
- Confirm dependencies, versions and scripts in package.json.
  API and database
- Follow existing NestJS modules, controllers, services, DTOs and models.
- Keep controllers thin and business logic in services.
- Validate input using established DTO/validation conventions. Use typed values; do not bypass errors with any.
- Preserve JWT access/refresh behavior, guards, roles and order ownership checks.
- Never return password hashes, tokens belonging to other users or sensitive internal details.
- Use existing environment configuration for database connections and secrets; never hardcode credentials.
- Preserve database data. Follow the established schema migration strategy; never reset, drop or truncate data to fix an error.
- Keep existing REST routes, status codes and response shapes compatible.
- For API changes, inspect only affected mobile RTK Query consumers; coordinate contract changes explicitly.
  Verification
- Run relevant existing package scripts, tests and builds.
- Use a local development/test database for verification; do not modify production data.
- Report untested database or integration behavior honestly.