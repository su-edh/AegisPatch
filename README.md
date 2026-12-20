# AegisPatch: Omega Agent Team

## Setup

1. Install dependencies
   
   npm install

2. Configure required environment variables
   
   cp .env.example .env
   
   (Edit the .env file as needed)

3. Compile the TypeScript agents:
   
   npx tsc

4. Run the agents:
   
   node dist/agents/main.js

## Project Structure
- `/agents/`: TypeScript source files for the agents
- `/dist/agents/`: Compiled JavaScript output (after `npx tsc`)
- `/runs/`: Step-by-step logs with timestamps

## Agents & Workflow
- **Agent 1 (Scanner Agent):**
  - Scans the repo for vulnerable npm packages (e.g., using npm audit logic)
  - Inspects files for vulnerable or problematic code (basic static analysis)
  - Saves progress so state can be resumed on restart
- **Agent 2 (Fixer Agent):**
  - Reads issues from Agent 1
  - Automatically fixes vulnerabilities or bad code and raises a PR (stubbed logic)
  - Saves progress/logs every step

## References
- [Omega repo](https://github.com/future-agi/omega)
- `examples/cookbook/39-crash-safe-workflow`
- `examples/cookbook/41-nightly-scheduled-agent`

## SonarQube
- Ensure your changes pass SonarQube quality checks if a scanner is integrated.

## License
MIT
