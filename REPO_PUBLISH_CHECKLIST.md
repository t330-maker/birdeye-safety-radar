# Repository Publish Checklist

Do not publish until user gives specific confirmation.

## Pre-Publish

- Confirm `npm test` passes.
- Confirm `npm run validate` passes.
- Confirm no `.env` file is committed.
- Confirm no real `BIRDEYE_API_KEY` appears in files.
- Confirm live run evidence exists after the API key is available.
- Confirm the README clearly states that this is a monitoring/ranking tool, not trading advice.

## Suggested GitHub Metadata

Repository name:

`birdeye-safety-radar`

Description:

`Birdeye-powered Solana token radar for early monitoring and safety scoring.`

Topics:

`birdeye`, `solana`, `tokens`, `security`, `radar`, `defi`, `cli`

Visibility:

Public only after explicit confirmation.

## After Publish

- Run the keyed 50-call workflow from the bounty requirements.
- Save output evidence.
- Copy public repo URL into `submissions/birdeye-safety-radar/SUBMISSION_ANSWERS.md`.
- Confirm whether an X progress post is required before Superteam submit.
