# AGENTS.md — ReSource Development Guidelines

This document defines the architecture, workflow, security, and business rules for developing **ReSource**, a construction material exchange marketplace.

## 1. PROJECT ARCHITECTURE
- Follow the existing repository structure and technology stack.
- Follow shared API and database contracts.
- Preserve existing working functionality.
- Use modular, maintainable and secure code.

## 2. TEAM RESPONSIBILITIES
- **Minhaz**: Backend and database.
- **Mohian**: Frontend and UI.
- **Sudipta**: Nearby discovery, requests, reviews, messaging and integration testing.

## 3. AUTONOMOUS DEVELOPMENT
- You are authorized to inspect, create, modify, debug, refactor and improve project code.
- Resolve API mismatches, database inconsistencies, integration problems, build errors and security issues whenever safely possible.
- Do not stop just because an unexpected problem occurs.

## 4. PRE-COMMIT REQUIREMENTS
Before every commit:
- Inspect all changed files.
- Review the complete Git diff.
- Check for accidental deletions and unrelated changes.
- Check API and database compatibility.
- Check authentication and authorization.
- Check for exposed secrets.
- Run relevant tests and build commands.
- Fix detected problems before committing.

## 5. AUTOMATIC COMMIT AND PUSH
After successful verification:
- Stage only relevant files.
- Create meaningful commit messages.
- Commit automatically.
- Push to the assigned feature branch.
- Report the commit hash and changes.

## 6. GITHUB PROTECTION
- Never commit directly to `main`.
- Never merge into `main` automatically.
- Use individual member branches.
- Create Pull Requests for integration.
- Human approval is required before merging.
- Never force push without approval.

## 7. SECURITY
- Never commit `.env` files or credentials.
- Never expose Firebase or database secrets.
- Use parameterized SQL queries.
- Never bypass authentication or authorization.

## 8. DATABASE SAFETY
- Preserve existing data.
- Use safe database migrations.
- Never perform destructive database operations without approval.

## 9. BUSINESS RULES
- No online payments.
- No middleman system.
- Buyers visit sellers to purchase materials.
- Nearby discovery defaults to 1 km.
- Support buyer requests, seller decisions, price negotiation, reviews and messaging.

## 10. REPORTING
After each task, report:
- Implemented changes.
- Problems discovered and fixed.
- Modified files.
- Dependencies added.
- Tests actually executed and their results.
- Commit hash.
- Push status.
- Remaining limitations.
