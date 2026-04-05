#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createAuthClient, GoogleDocsClient } from "./google-docs.js";

const server = new McpServer({
  name: "google-docs",
  version: "1.0.0",
});

let client: GoogleDocsClient;

function getClient(): GoogleDocsClient {
  if (!client) {
    const auth = createAuthClient();
    client = new GoogleDocsClient(auth);
  }
  return client;
}

// --- Tools ---

server.tool(
  "list_documents",
  "List recent Google Docs documents",
  {
    max_results: z.number().min(1).max(100).default(20).describe("Maximum number of documents to return"),
  },
  async ({ max_results }) => {
    const docs = await getClient().listDocuments(max_results);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(docs, null, 2),
        },
      ],
    };
  }
);

server.tool(
  "read_document",
  "Read the full text content of a Google Doc",
  {
    document_id: z.string().describe("The Google Doc document ID (from the URL or list_documents)"),
  },
  async ({ document_id }) => {
    const doc = await getClient().readDocument(document_id);
    return {
      content: [
        {
          type: "text" as const,
          text: `# ${doc.title}\n\nURL: ${doc.url}\n\n---\n\n${doc.body}`,
        },
      ],
    };
  }
);

server.tool(
  "create_document",
  "Create a new Google Doc",
  {
    title: z.string().describe("Title of the new document"),
    content: z.string().optional().describe("Initial text content for the document"),
  },
  async ({ title, content }) => {
    const doc = await getClient().createDocument(title, content);
    return {
      content: [
        {
          type: "text" as const,
          text: `Document created:\n${JSON.stringify(doc, null, 2)}`,
        },
      ],
    };
  }
);

server.tool(
  "append_text",
  "Append text to the end of a Google Doc",
  {
    document_id: z.string().describe("The Google Doc document ID"),
    text: z.string().describe("Text to append to the document"),
  },
  async ({ document_id, text }) => {
    await getClient().appendText(document_id, text);
    return {
      content: [
        {
          type: "text" as const,
          text: `Text appended successfully to document ${document_id}.`,
        },
      ],
    };
  }
);

server.tool(
  "replace_text",
  "Find and replace text in a Google Doc",
  {
    document_id: z.string().describe("The Google Doc document ID"),
    find: z.string().describe("Text to find (case-sensitive)"),
    replace: z.string().describe("Text to replace with"),
  },
  async ({ document_id, find, replace }) => {
    const count = await getClient().replaceText(document_id, find, replace);
    return {
      content: [
        {
          type: "text" as const,
          text: `Replaced ${count} occurrence(s) of "${find}" with "${replace}".`,
        },
      ],
    };
  }
);

server.tool(
  "search_documents",
  "Search Google Docs by content or title",
  {
    query: z.string().describe("Search query"),
    max_results: z.number().min(1).max(50).default(10).describe("Maximum number of results"),
  },
  async ({ query, max_results }) => {
    const docs = await getClient().searchDocuments(query, max_results);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(docs, null, 2),
        },
      ],
    };
  }
);

// --- Start ---

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Google Docs MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
