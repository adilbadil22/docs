#!/usr/bin/env tsx
/**
 * OAuth2 authentication helper.
 * Run with: npm run auth
 *
 * This script helps you obtain a refresh token for Google Docs API access.
 * You need to create OAuth2 credentials in Google Cloud Console first:
 * 1. Go to https://console.cloud.google.com/apis/credentials
 * 2. Create an OAuth 2.0 Client ID (Desktop app)
 * 3. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables
 * 4. Run this script to get a refresh token
 */

import { google } from "googleapis";
import http from "node:http";
import { URL } from "node:url";

const SCOPES = [
  "https://www.googleapis.com/auth/documents",
  "https://www.googleapis.com/auth/drive.readonly",
];

const REDIRECT_PORT = 3000;
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/callback`;

async function main() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error("Error: Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables.");
    console.error("");
    console.error("To get these credentials:");
    console.error("1. Go to https://console.cloud.google.com/apis/credentials");
    console.error("2. Create an OAuth 2.0 Client ID (type: Desktop app)");
    console.error("3. Enable Google Docs API and Google Drive API");
    process.exit(1);
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent",
  });

  console.log("Opening browser for authorization...");
  console.log("");
  console.log("If the browser doesn't open, visit this URL manually:");
  console.log(authUrl);
  console.log("");

  const open = (await import("open")).default;
  await open(authUrl);

  const code = await waitForCallback();

  const { tokens } = await oauth2Client.getToken(code);

  console.log("Authentication successful!");
  console.log("");
  console.log("Add this to your MCP server environment config:");
  console.log(`  GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`);
  console.log("");

  process.exit(0);
}

function waitForCallback(): Promise<string> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url!, `http://localhost:${REDIRECT_PORT}`);
      const code = url.searchParams.get("code");
      const error = url.searchParams.get("error");

      if (error) {
        res.writeHead(400, { "Content-Type": "text/html" });
        res.end("<h1>Authorization failed</h1><p>You can close this tab.</p>");
        server.close();
        reject(new Error(`Authorization error: ${error}`));
        return;
      }

      if (code) {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end("<h1>Authorization successful!</h1><p>You can close this tab and return to the terminal.</p>");
        server.close();
        resolve(code);
        return;
      }

      res.writeHead(404);
      res.end();
    });

    server.listen(REDIRECT_PORT, () => {
      console.log(`Waiting for callback on port ${REDIRECT_PORT}...`);
    });
  });
}

main().catch(console.error);
