import { google, docs_v1, drive_v3 } from "googleapis";
import { OAuth2Client } from "google-auth-library";

export interface DocumentInfo {
  id: string;
  title: string;
  url: string;
}

export interface DocumentContent {
  id: string;
  title: string;
  body: string;
  url: string;
}

export function createAuthClient(): OAuth2Client {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "Missing Google OAuth2 credentials. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REFRESH_TOKEN."
    );
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

function extractText(content: docs_v1.Schema$StructuralElement[]): string {
  const parts: string[] = [];

  for (const element of content) {
    if (element.paragraph) {
      const paragraphText = element.paragraph.elements
        ?.map((e) => e.textRun?.content ?? "")
        .join("") ?? "";
      parts.push(paragraphText);
    } else if (element.table) {
      for (const row of element.table.tableRows ?? []) {
        const cells = row.tableCells?.map((cell) => {
          return extractText(cell.content ?? []).trim();
        }) ?? [];
        parts.push("| " + cells.join(" | ") + " |");
      }
      parts.push("");
    } else if (element.sectionBreak) {
      parts.push("---\n");
    }
  }

  return parts.join("");
}

export class GoogleDocsClient {
  private docs: docs_v1.Docs;
  private drive: drive_v3.Drive;

  constructor(auth: OAuth2Client) {
    this.docs = google.docs({ version: "v1", auth });
    this.drive = google.drive({ version: "v3", auth });
  }

  async listDocuments(maxResults: number = 20): Promise<DocumentInfo[]> {
    const res = await this.drive.files.list({
      q: "mimeType='application/vnd.google-apps.document' and trashed=false",
      pageSize: maxResults,
      fields: "files(id, name, webViewLink)",
      orderBy: "modifiedTime desc",
    });

    return (res.data.files ?? []).map((f) => ({
      id: f.id!,
      title: f.name!,
      url: f.webViewLink!,
    }));
  }

  async readDocument(documentId: string): Promise<DocumentContent> {
    const doc = await this.docs.documents.get({ documentId });
    const body = extractText(doc.data.body?.content ?? []);

    return {
      id: doc.data.documentId!,
      title: doc.data.title!,
      body,
      url: `https://docs.google.com/document/d/${doc.data.documentId}/edit`,
    };
  }

  async createDocument(title: string, content?: string): Promise<DocumentInfo> {
    const doc = await this.docs.documents.create({
      requestBody: { title },
    });

    const documentId = doc.data.documentId!;

    if (content) {
      await this.docs.documents.batchUpdate({
        documentId,
        requestBody: {
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: content,
              },
            },
          ],
        },
      });
    }

    return {
      id: documentId,
      title,
      url: `https://docs.google.com/document/d/${documentId}/edit`,
    };
  }

  async appendText(documentId: string, text: string): Promise<void> {
    const doc = await this.docs.documents.get({ documentId });
    const endIndex = doc.data.body?.content?.at(-1)?.endIndex ?? 1;

    await this.docs.documents.batchUpdate({
      documentId,
      requestBody: {
        requests: [
          {
            insertText: {
              location: { index: endIndex - 1 },
              text,
            },
          },
        ],
      },
    });
  }

  async replaceText(documentId: string, find: string, replace: string): Promise<number> {
    const res = await this.docs.documents.batchUpdate({
      documentId,
      requestBody: {
        requests: [
          {
            replaceAllText: {
              containsText: {
                text: find,
                matchCase: true,
              },
              replaceText: replace,
            },
          },
        ],
      },
    });

    const replaceResult = res.data.replies?.[0]?.replaceAllText;
    return replaceResult?.occurrencesChanged ?? 0;
  }

  async searchDocuments(query: string, maxResults: number = 10): Promise<DocumentInfo[]> {
    const res = await this.drive.files.list({
      q: `mimeType='application/vnd.google-apps.document' and trashed=false and fullText contains '${query.replace(/'/g, "\\'")}'`,
      pageSize: maxResults,
      fields: "files(id, name, webViewLink)",
      orderBy: "relevance",
    });

    return (res.data.files ?? []).map((f) => ({
      id: f.id!,
      title: f.name!,
      url: f.webViewLink!,
    }));
  }
}
