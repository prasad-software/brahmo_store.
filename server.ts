import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { dbStore, isSupabaseConfigured, supabaseClient } from "./src/db";
import { generateThreeLevels } from "./src/lib/generator";
import { normalizeSections } from "./src/lib/section-normalizer";

// Load environment configurations
dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Request body parsing
  app.use(express.json());

  // Auto-sync with Supabase on API calls
  app.use(async (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      try {
        await dbStore.syncWithSupabase();
      } catch (err) {
        console.error("Auto-sync middleware error:", err);
      }
    }
    next();
  });

  // --- API ROUTING ENDPOINTS ---
  
  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date() });
  });

  // Get Supabase sync status
  app.get("/api/supabase/status", async (req, res) => {
    let tableExists = false;
    let dataLoaded = false;
    let errorMsg = dbStore.supabaseError;

    if (isSupabaseConfigured && supabaseClient) {
      try {
        const { data, error } = await supabaseClient
          .from('brahmo_store')
          .select('id')
          .eq('id', 'master_store')
          .maybeSingle();

        if (error) {
          errorMsg = error.message;
        } else {
          tableExists = true;
          if (data) dataLoaded = true;
        }
      } catch (e: any) {
        errorMsg = e.message || String(e);
      }
    }

    // Merge errors if background write failed
    if (dbStore.supabaseError && !errorMsg) {
      errorMsg = dbStore.supabaseError;
    }

    res.json({
      configured: isSupabaseConfigured,
      supabaseUrl: process.env.SUPABASE_URL ? process.env.SUPABASE_URL.replace(/(https?:\/\/)(.*)/, "$1***$2".substring(0, 15)) : null,
      tableExists,
      dataLoaded,
      errorMsg,
      usingSupabase: isSupabaseConfigured && tableExists && dbStore.isLoadedFromSupabase()
    });
  });

  // Manually trigger seed bootstrap to cloud
  app.post("/api/supabase/sync", async (req, res) => {
    if (!isSupabaseConfigured) {
      return res.status(400).json({ success: false, error: "Supabase is not configured in environment variables." });
    }
    try {
      await dbStore.saveToSupabase();
      res.json({ success: true, message: "Successfully synchronized local store to Supabase master_store table." });
    } catch (e: any) {
      // Return a structured warning payload instead of raising an uncaught HTTP 500 error
      res.json({ success: false, error: e.message || String(e) });
    }
  });

  // Get pre-loaded matters
  app.get("/api/matters", (req, res) => {
    res.json(dbStore.matters);
  });

  // Get legal templates
  app.get("/api/templates", (req, res) => {
    res.json(dbStore.templates);
  });

  // Get statutory section conversions
  app.get("/api/section-mappings", (req, res) => {
    res.json(dbStore.sectionMappings);
  });

  // Get court headers formats
  app.get("/api/court-formats", (req, res) => {
    res.json(dbStore.courtFormats);
  });

  // CRUD for Knowledge Nodes (Supporting database persistence edits)
  app.get("/api/knowledge-nodes", (req, res) => {
    res.json(dbStore.knowledgeNodes);
  });

  // Create a new knowledge node (Supports capture & learn)
  app.post("/api/knowledge-nodes", (req, res) => {
    const { nodeType, title, content, practiceArea, tags, clientId, matterId } = req.body;
    
    if (!nodeType || !title || !content || !practiceArea) {
      return res.status(400).json({ error: "Missing required node attributes." });
    }

    // Auto-generate ID based on type
    const prefix = nodeType === "CONSTRAINT" ? "C" : nodeType === "ANTI_PATTERN" ? "AP" : nodeType === "DECISION" ? "D" : "CF";
    const sameTypeNodes = dbStore.knowledgeNodes.filter(n => n.nodeType === nodeType);
    const newId = `${prefix}-0${sameTypeNodes.length + 1}`;

    const newNode = {
      id: newId,
      nodeType,
      title,
      content,
      practiceArea,
      tags: Array.isArray(tags) ? tags : [tags],
      clientId: clientId || null,
      matterId: matterId || null
    };

    dbStore.knowledgeNodes.push(newNode);
    dbStore.save();

    res.status(201).json({ success: true, node: newNode });
  });

  // Edit an existing knowledge node
  app.put("/api/knowledge-nodes/:id", (req, res) => {
    const { id } = req.params;
    const { title, content, tags } = req.body;

    const nodeIndex = dbStore.knowledgeNodes.findIndex(n => n.id === id);
    if (nodeIndex === -1) {
      return res.status(404).json({ error: "Node not found." });
    }

    if (title) dbStore.knowledgeNodes[nodeIndex].title = title;
    if (content) dbStore.knowledgeNodes[nodeIndex].content = content;
    if (tags) dbStore.knowledgeNodes[nodeIndex].tags = Array.isArray(tags) ? tags : [tags];

    dbStore.save();
    res.json({ success: true, node: dbStore.knowledgeNodes[nodeIndex] });
  });

  // Delete an existing knowledge node
  app.delete("/api/knowledge-nodes/:id", (req, res) => {
    const { id } = req.params;
    const nodeIndex = dbStore.knowledgeNodes.findIndex(n => n.id === id);
    if (nodeIndex === -1) {
      return res.status(404).json({ error: "Node not found." });
    }

    dbStore.knowledgeNodes.splice(nodeIndex, 1);
    dbStore.save();
    res.json({ success: true });
  });

  // Core drafting simulation engine (Three-Tier generation!)
  app.post("/api/generate", async (req, res) => {
    const { matterId, userQuery } = req.body;

    if (!userQuery) {
      return res.status(400).json({ error: "Query is required for drafting." });
    }

    try {
      const result = await generateThreeLevels(matterId, userQuery);
      res.json(result);
    } catch (e: any) {
      console.error("Endpoint generation exception:", e);
      res.status(500).json({ error: e.message || "Drafting engine failure." });
    }
  });

  // Statics and SPA gateway handling via Vite
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Brahmo server booting on http://localhost:${PORT} in env: ${process.env.NODE_ENV || "development"}`);
  });
}

startServer();
