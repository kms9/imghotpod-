import cors from "cors";
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docsImgDir = path.join(rootDir, "docs", "img");
const clientDistDir = path.join(rootDir, "dist", "client");
const port = Number(process.env.PORT ?? 5173);
const isProduction = process.env.NODE_ENV === "production";

type ImageListItem = {
  path: string;
  url: string;
  width: number;
  height: number;
  alt: string;
};

async function readPngDimensions(filePath: string): Promise<{ width: number; height: number }> {
  const handle = await fs.open(filePath, "r");
  try {
    const buffer = Buffer.alloc(24);
    await handle.read(buffer, 0, 24, 0);
    const signature = buffer.subarray(0, 8).toString("hex");
    if (signature !== "89504e470d0a1a0a") {
      throw new Error(`Not a PNG file: ${filePath}`);
    }

    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20)
    };
  } finally {
    await handle.close();
  }
}

async function listDocsImages(): Promise<ImageListItem[]> {
  const files = await fs.readdir(docsImgDir);
  const pngFiles = files
    .filter((file) => file.toLowerCase().endsWith(".png"))
    .sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));

  return Promise.all(
    pngFiles.map(async (file) => {
      const dimensions = await readPngDimensions(path.join(docsImgDir, file));
      return {
        path: `docs/img/${file}`,
        url: `/assets/docs-img/${encodeURIComponent(file)}`,
        width: dimensions.width,
        height: dimensions.height,
        alt: path.basename(file, path.extname(file))
      };
    })
  );
}

async function createApp() {
  const app = express();

  app.use(cors({ origin: true }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/images", async (_request, response, next) => {
    try {
      response.json({ images: await listDocsImages() });
    } catch (error) {
      next(error);
    }
  });

  app.get("/assets/docs-img/:filename", async (request, response, next) => {
    try {
      const filename = request.params.filename;
      const filePath = path.resolve(docsImgDir, filename);
      const isInsideDocsImg = filePath.startsWith(`${docsImgDir}${path.sep}`);

      if (!isInsideDocsImg) {
        response.status(400).json({ error: "Invalid image path" });
        return;
      }

      await fs.access(filePath);
      response.type("png").sendFile(filePath);
    } catch (error) {
      next(error);
    }
  });

  if (isProduction) {
    app.use(express.static(clientDistDir));
    app.use((request, response, next) => {
      if (request.method === "GET") {
        response.sendFile(path.join(clientDistDir, "index.html"));
        return;
      }
      next();
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      root: rootDir,
      appType: "spa",
      configFile: false,
      plugins: [react()],
      server: { middlewareMode: true }
    });
    app.use(vite.middlewares);
  }

  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      _next: express.NextFunction
    ) => {
      const message = error instanceof Error ? error.message : "Unknown server error";
      response.status(500).json({ error: message });
    }
  );

  return app;
}

createApp()
  .then((app) => {
    app.listen(port, () => {
      console.log(`Leaflet image canvas running at http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
