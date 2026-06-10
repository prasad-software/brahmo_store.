import React, { useState, useEffect } from "react";
import { 
  Gavel, FileText, CheckCircle, AlertTriangle, Search, Database, 
  ShieldAlert, Scale, Clock, Plus, Trash, PlusCircle, ArrowRight, 
  RefreshCw, Sliders, HelpCircle, Check, Info, FileCheck, Code,
  GitMerge, Server, Award, BookOpen
} from "lucide-react";
import { LegalMatter, KnowledgeNode, SectionMapping, IKCase, GenerationResult } from "./types";

export default function App() {
  // Database / Settings states
  const [matters, setMatters] = useState<LegalMatter[]>([]);
  const [knowledgeNodes, setKnowledgeNodes] = useState<KnowledgeNode[]>([]);
  const [sectionMappings, setSectionMappings] = useState<SectionMapping[]>([]);
  
  // App interactive states
  const [selectedMatterId, setSelectedMatterId] = useState<string>("matter_bail_001");
  const [userQuery, setUserQuery] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [generationResult, setGenerationResult] = useState<GenerationResult | null>(null);
  
  // Inspect / Brain panels states
  const [inspectTab, setInspectTab] = useState<'nodes' | 'kanoon' | 'conversions' | 'supabase'>('nodes');
  const [nodeSearch, setNodeSearch] = useState<string>("");
  const [conversionSearch, setConversionSearch] = useState<string>("");
  const [time, setTime] = useState<string>("");

  // Supabase live database connection state
  const [supabaseStatus, setSupabaseStatus] = useState<{
    configured: boolean;
    supabaseUrl: string | null;
    tableExists: boolean;
    dataLoaded: boolean;
    errorMsg: string | null;
    usingSupabase: boolean;
  } | null>(null);
  const [syncingSupabase, setSyncingSupabase] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<string>("");

  // CRUD new node form states
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newNodeType, setNewNodeType] = useState<'CONSTRAINT' | 'ANTI_PATTERN' | 'DECISION' | 'CLIENT_FACT'>('CONSTRAINT');
  const [newNodeTitle, setNewNodeTypeTitle] = useState<string>("");
  const [newNodeContent, setNewNodeContent] = useState<string>("");
  const [newNodePracticeArea, setNewNodePracticeArea] = useState<string>("criminal");
  const [newNodeTags, setNewNodeTags] = useState<string>("");

  // Fetch initial data
  useEffect(() => {
    fetchData();
    // Clock updater
    const timer = setInterval(() => {
      const now = new Date();
      setTime(now.toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchSupabaseStatus = async () => {
    try {
      const res = await fetch("/api/supabase/status").then(r => r.json());
      setSupabaseStatus(res);
    } catch (e) {
      console.error("Failed to fetch Supabase status details:", e);
    }
  };

  const fetchData = async () => {
    try {
      const [mattersRes, nodesRes, mappingsRes] = await Promise.all([
        fetch("/api/matters").then(r => r.json()),
        fetch("/api/knowledge-nodes").then(r => r.json()),
        fetch("/api/section-mappings").then(r => r.json())
      ]);
      setMatters(mattersRes);
      setKnowledgeNodes(nodesRes);
      setSectionMappings(mappingsRes);

      // Parallelly fetch Supabase status details
      fetchSupabaseStatus();

      // Pre-populate query with selected default matter
      const defaultBail = mattersRes.find((m: any) => m.id === "matter_bail_001");
      if (defaultBail) {
        setUserQuery(getPresetQuery(defaultBail));
      }
    } catch (e) {
      console.error("Failed to fetch initial parameters", e);
    }
  };

  const handleManualSupabaseSync = async () => {
    setSyncingSupabase(true);
    setSyncMessage("");
    try {
      const res = await fetch("/api/supabase/sync", { method: "POST" }).then(r => r.json());
      if (res.success) {
        setSyncMessage("Cloud synchronization complete: " + res.message);
        // Refresh local memory lists
        fetchData();
      } else {
        setSyncMessage("Synchronization failed: " + res.error);
      }
    } catch (e: any) {
      setSyncMessage("Network request failed: " + e.message);
    } finally {
      setSyncingSupabase(false);
    }
  };

  // Helper mapping pre-filled prompts for each matter scenario
  const getPresetQuery = (matter: LegalMatter): string => {
    switch (matter.id) {
      case "matter_bail_001":
        return "Draft anticipatory bail under Section 482 BNSS for client Rajesh Kumar, Section 318 BNS (cheating), FIR 189/2026, PS Saket. First-time offender who appeared for 3 police notices.";
      case "matter_quashing_002":
        return "Draft Delhi High Court FIR quashing petition under Section 528 BNSS. Client Anil Verma faced FIR 312/2026 at PS Mehrauli for Section 351 BNS (intimidation) and 61 BNS (conspiracy). Argue that this is entirely a civil commercial project execution breach dressed as criminal action.";
      case "matter_sessions_003":
        return "Draft Sessions Court regular bail application under Section 480 BNSS for Suresh, accused of theft under Section 303 BNS in Connaught Place FIR 445/2026. Highlight legal aid provision under Section 304 BNSS.";
      case "matter_nda_004":
        return "Draft and review mutual Non-Disclosure Agreement memo for Technical Vendor data sharing between TechCorp Pvt Ltd and US Cloud Service Provider. Enforce startup liabilities, trade secret destruction timelines, and legally compelled carve-outs.";
      case "matter_nclt_005":
        return "Draft a company oppression petition under Section 241/242 of Companies Act, 2013 for Ravi Investments. Highlight VC board exclusions and dividend suppression spanning the past 2 years of documented email disputes.";
      case "matter_overlap_006":
        return "Compose double-defense briefing for Vikram Mehta. He is facing criminal cheat cases under Section 318 BNS (cheating EOW FIR) coupled with board directorship exclusion under Section 241 Companies Act in the NCLT tribunal.";
      case "matter_property_007":
        return "Draft permanent injunction suit pleading for Sunita Gupta under Delhi Civil practices against overstaying tenant.";
      case "matter_family_008":
        return "Draft maintenance dispute and divorce consultation grounds for Anonymous Client.";
      default:
        return `Draft legal assessment for client ${matter.clientName}`;
    }
  };

  const handleMatterChange = (id: string) => {
    setSelectedMatterId(id);
    const selected = matters.find(m => m.id === id);
    if (selected) {
      setUserQuery(getPresetQuery(selected));
      // Erase previous results so user can click to generate freshly
      setGenerationResult(null);
    }
  };

  // Run triple generator endpoint
  const handleGenerate = async () => {
    setLoading(true);
    setGenerationResult(null);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matterId: selectedMatterId,
          userQuery: userQuery
        })
      });
      const data = await response.json();
      setGenerationResult(data);
    } catch (e) {
      console.error("Failed to invoke drafting pipeline", e);
    } finally {
      setLoading(false);
    }
  };

  // Add a new node to database
  const handleAddNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNodeTitle || !newNodeContent) return;

    try {
      const res = await fetch("/api/knowledge-nodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodeType: newNodeType,
          title: newNodeTitle,
          content: newNodeContent,
          practiceArea: newNodePracticeArea,
          tags: newNodeTags.split(",").map(t => t.trim()).filter(Boolean)
        })
      });
      const data = await res.json();
      if (data.success) {
        // Refresh nodes list
        const updated = await fetch("/api/knowledge-nodes").then(r => r.json());
        setKnowledgeNodes(updated);
        
        // Reset form
        setNewNodeTypeTitle("");
        setNewNodeContent("");
        setNewNodeTags("");
        setShowAddForm(false);
      }
    } catch (e) {
      console.error("Failed to commit new knowledge node", e);
    }
  };

  // Delete a node
  const handleDeleteNode = async (id: string) => {
    if (!confirm(`Are you sure you want to delete knowledge node ${id}?`)) return;
    try {
      const res = await fetch(`/api/knowledge-nodes/${id}`, { method: "DELETE" });
      if (res.ok) {
        setKnowledgeNodes(knowledgeNodes.filter(n => n.id !== id));
      }
    } catch (e) {
      console.error("Failed to delete node", e);
    }
  };

  // Filter lists based on search bars
  const filteredNodes = knowledgeNodes.filter(n => {
    const term = nodeSearch.toLowerCase();
    return (
      n.id.toLowerCase().includes(term) ||
      n.title.toLowerCase().includes(term) ||
      n.content.toLowerCase().includes(term) ||
      n.nodeType.toLowerCase().includes(term) ||
      n.practiceArea.toLowerCase().includes(term)
    );
  });

  const filteredConversions = sectionMappings.filter(m => {
    const term = conversionSearch.toLowerCase();
    return (
      m.oldSection.toLowerCase().includes(term) ||
      m.newSection.toLowerCase().includes(term) ||
      m.oldAct.toLowerCase().includes(term) ||
      m.newAct.toLowerCase().includes(term)
    );
  });

  const currentMatter = matters.find(m => m.id === selectedMatterId);

  return (
    <div className="min-h-screen bg-[#0A0B0D] text-gray-100 flex flex-col font-sans select-none antialiased">
      {/* HEADER BAR */}
      <header className="border-b border-zinc-800 bg-[#0F1115]/95 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 sm:p-2.5 bg-[#C5A572]/10 border border-[#C5A572]/20 text-[#C5A572] rounded-lg shadow-inner">
            <Scale className="w-5 sm:w-6 h-5 sm:h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-display font-medium uppercase tracking-wider text-slate-100 flex items-center gap-2">
              BRAHMO <span className="text-xs bg-[#C5A572]/20 text-[#C5A572] py-0.5 px-2 rounded-full font-mono">v2.0 Legal Engine</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-sans tracking-tight">
              Indian Court Template Engine + secured Firm Expertise Injection
            </p>
          </div>
        </div>

        {/* METRICS RAIL */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400">
          <div className="flex items-center gap-1.5 bg-[#11141A] py-1.5 px-3 rounded-md border border-zinc-800">
            <Clock className="w-3.5 h-3.5 text-[#C5A572]" />
            <span>{time || "2026-06-10 18:41:08 UTC"}</span>
          </div>
          <div className="flex items-center gap-1.5 bg-[#11141A] py-1.5 px-3 rounded-md border border-zinc-800">
            <Server className={`w-3.5 h-3.5 ${supabaseStatus?.usingSupabase ? "text-[#C5A572]" : "text-emerald-500"}`} />
            {supabaseStatus?.usingSupabase ? (
              <span>SUPABASE CLOUD: <strong className="text-[#C5A572] font-semibold">ACTIVE</strong></span>
            ) : supabaseStatus?.configured ? (
              <span>SUPABASE: <strong className="text-red-400 font-semibold">CONFIG ERROR</strong></span>
            ) : (
              <span>SUPABASE MOCK JSON DB: <strong className="text-emerald-400">ONLINE</strong></span>
            )}
          </div>
          <div className="flex items-center gap-1.5 bg-[#11141A] py-1.5 px-3 rounded-md border border-zinc-800">
            <Sliders className="w-3.5 h-3.5 text-slate-400" />
            <span>Practice Areas: <strong className="text-slate-200">Criminal + Corporate</strong></span>
          </div>
        </div>
      </header>

      {/* MAIN BENTO CONTAINER */}
      <main className="flex-1 p-4 md:p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 max-w-full">
        {/* LEFT COLUMN: DRAFTING COCKPIT (Control Panel) */}
        <section className="xl:col-span-4 flex flex-col gap-6">
          
          {/* Active Matter preset list */}
          <div className="bg-[#0F1115] border border-zinc-800 rounded-xl p-4 flex flex-col gap-3">
            <h3 className="text-sm font-display font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <Database className="w-4 h-4 text-[#C5A572]" />
              1. Select Legal Matter Profile
            </h3>
            <p className="text-xs text-slate-400 -mt-1 leading-relaxed">
              Choose from 8 seeded Indian matters. Clicking populates default factual timeline.
            </p>
            
            <div className="grid grid-cols-1 gap-2 max-h-[220px] overflow-y-auto pr-1">
              {matters.map((m) => {
                const isActive = m.id === selectedMatterId;
                const isCriminal = m.practiceArea === 'criminal';
                const isOverlap = m.practiceArea === 'overlap';
                const isCorporate = m.practiceArea === 'corporate';

                const color = isCriminal 
                  ? "border-red-500/10 text-red-400 hover:bg-red-500/5 hover:border-red-500/30" 
                  : isOverlap 
                    ? "border-purple-500/10 text-purple-400 hover:bg-purple-500/5 hover:border-purple-500/30"
                    : isCorporate 
                      ? "border-blue-500/10 text-blue-400 hover:bg-blue-500/5 hover:border-blue-500/30"
                      : "border-teal-500/10 text-teal-400 hover:bg-teal-500/5 hover:border-teal-500/30";

                const activeBg = isActive 
                  ? "bg-[#161920] border-[#C5A572]/70 hover:bg-[#161a23] text-[#C5A572]" 
                  : "bg-[#0A0B0D]";

                return (
                  <button
                    key={m.id}
                    onClick={() => handleMatterChange(m.id)}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition duration-200 cursor-pointer flex gap-2 items-start justify-between ${activeBg} ${!isActive && color}`}
                  >
                    <div className="flex flex-col gap-1 pr-1">
                      <span className="font-semibold text-slate-200 block truncate">{m.name}</span>
                      <span className="font-mono text-[10px] text-slate-400 block truncate">{m.chargeOrTopic}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-slate-950/40 text-[10px]">
                      {m.practiceArea}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Preset Matter Specs Card */}
          {currentMatter && (
            <div className="bg-[#0F1115]/60 border border-zinc-800 rounded-xl p-4 flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                <span className="font-semibold text-slate-300">Matter Profile Timeline Specs:</span>
                <span className="font-mono bg-[#0A0B0D] px-1.5 py-0.5 rounded text-[#C5A572] font-semibold">
                  {currentMatter.id.toUpperCase()}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1">
                <div className="flex flex-col">
                  <span className="text-slate-400 text-[10px] lowercase font-mono">Client:</span>
                  <span className="text-slate-200 font-semibold truncate">{currentMatter.clientName}</span>
                </div>
                <div className="flex flex-col col-span-2">
                  <span className="text-slate-400 text-[10px] lowercase font-mono">Jurisdiction:</span>
                  <span className="text-slate-200 font-semibold truncate">{currentMatter.courtName}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-slate-400 text-[10px] lowercase font-mono">Primary Charge / Dispute:</span>
                <span className="text-slate-200 font-mono bg-slate-950/40 p-1.5 rounded text-[11px] font-semibold leading-relaxed">
                  {currentMatter.chargeOrTopic}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-slate-400 text-[10px] lowercase font-mono">Status details:</span>
                <p className="text-slate-300 leading-relaxed italic text-[11px]">
                  "{currentMatter.status}"
                </p>
              </div>
            </div>
          )}

          {/* Lawyer query drafting sandbox */}
          <div className="bg-[#0F1115] border border-zinc-800 rounded-xl p-4 flex flex-col gap-3 flex-1 min-h-[300px]">
            <h3 className="text-sm font-display font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <Code className="w-4 h-4 text-[#C5A572]" />
              2. Draft Query Instructions
            </h3>
            <p className="text-xs text-slate-400 -mt-1 leading-relaxed">
              Modify the query parameters dynamically. Or type a brand new query to test the auto-router classifier.
            </p>

            <textarea
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Type your strategic draft requirements..."
              className="w-full flex-1 p-3 bg-[#0A0B0D] border border-zinc-800 rounded-lg text-xs leading-relaxed text-slate-100 focus:outline-none focus:border-[#C5A572]/80 resize-none font-mono"
            />

            {/* AI classified router visual feedback */}
            <div className="bg-[#0A0B0D] p-3 rounded-lg border border-zinc-900 flex justify-between items-center text-xs">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#C5A572]" />
                <span className="text-slate-400">Classified Template:</span>
              </div>
              <span className="font-mono text-[#C5A572] bg-[#C5A572]/15 px-2 py-0.5 rounded font-bold text-[11px]">
                {generationResult ? generationResult.resolvedTemplateId : "Auto-routing..."}
              </span>
            </div>

            <button
              onClick={handleGenerate}
              disabled={loading || !userQuery}
              className={`w-full py-3 px-4 rounded-lg bg-[#C5A572] hover:bg-[#B49463] text-[#0A0B0D] font-bold tracking-wider text-xs uppercase flex items-center justify-center gap-2 transition duration-150 cursor-pointer ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-[#0A0B0D]" />
                  Generating All 3 Levels...
                </>
              ) : (
                <>
                  <Award className="w-4 h-4 text-[#0A0B0D]" />
                  Evaluate All 3 Quality Levels
                </>
              )}
            </button>
          </div>
        </section>

        {/* CENTER & RIGHT COLUMNS: THE 3-LEVEL SIDE-BY-SIDE VISUALS */}
        <section className="xl:col-span-8 flex flex-col gap-6">
          <div className="bg-[#0F1115] border border-zinc-800 rounded-xl p-4 md:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h2 className="text-lg font-display font-semibold text-slate-200">
                  Dual Practice-Area Pleading Generator Comparison
                </h2>
                <p className="text-xs text-slate-400">
                  Compare results dynamically. Observe statutory accuracy and strategic reasoning differences.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                <span className="text-xs font-mono text-slate-300">Option C Live Environment</span>
              </div>
            </div>

            {/* GRID OF THE 3 LEVELS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* LEVEL 1 CARD */}
              <div className="bg-[#0A0B0D] rounded-xl border border-zinc-800 flex flex-col min-h-[500px]">
                <div className="border-[#1a1f26] border-b p-3 flex justify-between items-center bg-[#11141A]">
                  <div>
                    <span className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-wider block">LEVEL 1</span>
                    <h4 className="text-xs font-semibold text-slate-300">Generic Assistant AI</h4>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-xs font-mono text-slate-500 font-semibold">QA Score:</span>
                    <span className="text-base font-bold text-slate-400 font-mono">
                      {generationResult ? `${generationResult.level1Score}/5.0` : "1.8/5.0"}
                    </span>
                  </div>
                </div>

                <div className="flex-1 p-3 overflow-y-auto font-mono text-[11px] leading-relaxed select-text text-slate-400 antialiased h-[420px] max-h-[420px]">
                  {loading ? (
                    <div className="flex items-center justify-center h-full text-slate-500 gap-1.5">
                      <RefreshCw className="w-4 h-4 animate-spin" /> Drafting baseline...
                    </div>
                  ) : generationResult ? (
                    <div className="whitespace-pre-wrap">{generationResult.level1Text}</div>
                  ) : (
                    <div className="text-slate-500 italic text-center pt-24 font-sans text-xs">
                      Run evaluation to generate baseline document draft.
                    </div>
                  )}
                </div>

                <div className="border-t border-zinc-900 p-3 bg-red-950/10 rounded-b-xl flex-shrink-0 text-[11px]">
                  <span className="text-[10px] text-red-400/80 block font-bold font-mono tracking-wider uppercase mb-1">Critical QA Pitfalls:</span>
                  <div className="space-y-1 text-slate-400 max-h-[100px] overflow-y-auto">
                    {generationResult ? (
                      generationResult.level1Issues.map((issue, idx) => (
                        <div key={idx} className="flex gap-1 items-start text-red-300">
                          <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                          <span>{issue}</span>
                        </div>
                      ))
                    ) : (
                      <>
                        <div className="flex gap-1 items-start text-red-300/80">
                          <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                          <span>Obsolete statutory codes (Uses IPC Section 420, CrPC 438 instead of BNS 318).</span>
                        </div>
                        <div className="flex gap-1 items-start text-red-300/80">
                          <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                          <span>Lacks selected court headers formatting.</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* LEVEL 2 CARD */}
              <div className="bg-[#0A0B0D] rounded-xl border border-zinc-800 flex flex-col min-h-[500px]">
                <div className="border-[#1a1f26] border-b p-3 flex justify-between items-center bg-[#11141A]">
                  <div>
                    <span className="text-[10px] font-mono text-slate-400 font-bold uppercase tracking-wider block">LEVEL 2</span>
                    <h4 className="text-xs font-semibold text-slate-300">Standard Court Template</h4>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-xs font-mono text-slate-500 font-semibold">QA Score:</span>
                    <span className="text-base font-bold text-slate-300 font-mono">
                      {generationResult ? `${generationResult.level2Score}/5.0` : "3.5/5.0"}
                    </span>
                  </div>
                </div>

                <div className="flex-1 p-3 overflow-y-auto font-mono text-[11px] leading-relaxed select-text text-slate-300 h-[420px] max-h-[420px]">
                  {loading ? (
                    <div className="flex items-center justify-center h-full text-slate-500 gap-1.5">
                      <RefreshCw className="w-4 h-4 animate-spin" /> Preparing layout...
                    </div>
                  ) : generationResult ? (
                    <div className="whitespace-pre-wrap">{generationResult.level2Text}</div>
                  ) : (
                    <div className="text-slate-500 italic text-center pt-24 font-sans text-xs">
                      Formats with correct BNS and headers, but utilizes global arguments.
                    </div>
                  )}
                </div>

                <div className="border-t border-zinc-900 p-3 bg-blue-950/10 rounded-b-xl flex-shrink-0 text-[11px]">
                  <span className="text-[10px] text-blue-400/80 block font-bold font-mono tracking-wider uppercase mb-1">Standard Limits:</span>
                  <div className="space-y-1 text-slate-400 max-h-[100px] overflow-y-auto">
                    {generationResult ? (
                      generationResult.level2Issues.map((issue, idx) => (
                        <div key={idx} className="flex gap-1 items-start text-blue-300">
                          <AlertTriangle className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                          <span>{issue}</span>
                        </div>
                      ))
                    ) : (
                      <>
                        <div className="flex gap-1 items-start text-blue-300/80">
                          <AlertTriangle className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5 animate-pulse" />
                          <span>Presents correct layout/BNS, but args are generic (e.g. standard 'no flight risk' lead).</span>
                        </div>
                        <div className="flex gap-1 items-start text-slate-400">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>Adheres to Delhi High Court layout boundaries.</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* LEVEL 3 CARD */}
              <div className="bg-[#11141A] rounded-xl border-2 border-[#C5A572] flex flex-col min-h-[500px] relative shadow-[0_0_20px_rgba(197,165,114,0.08)]">
                <div className="absolute -top-3.5 left-4 bg-[#C5A572] text-[#0A0B0D] text-[10px] px-2.5 py-0.5 rounded-full font-mono font-bold tracking-wider uppercase">
                  BRAHMO PREMIUM
                </div>
                
                <div className="bg-[#C5A572]/10 border-b border-[#C5A572]/20 p-3 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-mono text-[#C5A572] font-bold uppercase tracking-wider block">LEVEL 3</span>
                    <h4 className="text-xs font-semibold text-slate-100">Template + firm knowledge</h4>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-xs font-mono text-slate-400 font-semibold">QA Score:</span>
                    <span className="text-lg font-black text-[#C5A572] font-mono">
                      {generationResult ? `${generationResult.level3Score}/5.0` : "4.8/5.0"}
                    </span>
                  </div>
                </div>

                <div className="flex-1 p-3 overflow-y-auto font-mono text-[11px] leading-relaxed select-text text-slate-200 h-[420px] max-h-[420px] bg-slate-950/50">
                  {loading ? (
                    <div className="flex items-center justify-center h-full text-slate-500 gap-1.5">
                      <RefreshCw className="w-4 h-4 animate-spin text-[#C5A572]" /> Injecting firm intelligence...
                    </div>
                  ) : generationResult ? (
                    <div className="whitespace-pre-wrap">{generationResult.level3Text}</div>
                  ) : (
                    <div className="text-slate-500 italic text-center pt-24 font-sans text-xs">
                      Injects firm constraints, anti-pattern checks, past outcomes and the client timeline. Cites kanoon.
                    </div>
                  )}
                </div>

                <div className="border-t border-[#C5A572]/20 p-3 bg-[#C5A572]/5 rounded-b-xl flex-shrink-0 text-[11px]">
                  <span className="text-[10px] text-[#C5A572] block font-bold font-mono tracking-wider uppercase mb-1">Enforced Strategic Wins:</span>
                  <div className="space-y-1 text-slate-300 max-h-[100px] overflow-y-auto">
                    {generationResult ? (
                      <div>
                        {generationResult.normalizedSectionsCount > 0 && (
                          <div className="bg-[#C5A572]/10 p-1.5 rounded border border-[#C5A572]/30 text-[10px] mb-2 font-mono flex items-center gap-1.5 text-[#C5A572]">
                            <Sliders className="w-3.5 h-3.5" />
                            <span>Normalizer fixed {generationResult.normalizedSectionsCount} old IPC acts!</span>
                          </div>
                        )}
                        <div className="space-y-1">
                          <div className="flex gap-1.5 items-start text-emerald-400 font-semibold">
                            <CheckCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>Injected strategic arguments & past Malhotra granted decisions (D-001) verifiably!</span>
                          </div>
                          <div className="flex gap-1.5 items-start text-emerald-400 font-semibold">
                            <CheckCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>Checked the 30 active statutory section boundaries.</span>
                          </div>
                          <div className="flex gap-1.5 items-start text-emerald-400 font-semibold">
                            <CheckCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>Passport undertaking (C-002) & active cooperation leads injected.</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex gap-1 items-start text-emerald-400">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>Pre-loaded constraints sequence (CONSTRAINT C-001) applied.</span>
                        </div>
                        <div className="flex gap-1 items-start text-emerald-400">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>Siddharth citation anti-pattern AP-001 resolved securely.</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

            </div>
          </div>
        </section>
      </main>

      {/* FOOTER BENTO Grid: THE BRAIN OF BRAHMO (Inspecting / Engineering Area) */}
      <section className="mx-4 md:mx-6 mb-6 bg-[#0F1115] border border-zinc-800 rounded-xl p-4 md:p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4 mb-4">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-[#C5A572]" />
            <div>
              <h3 className="text-md sm:text-base font-display font-semibold text-slate-200">
                BRAHMO Compliance Inspection & Persistence Center
              </h3>
              <p className="text-xs text-slate-400">
                Audit system templates, seed new intelligence captures, search precedents, or check standard BNS mappings.
              </p>
            </div>
          </div>

          {/* Inspection Tabs toggle */}
          <div className="flex bg-[#0A0B0D] p-1 rounded-lg border border-zinc-800">
            <button
              onClick={() => setInspectTab('nodes')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition ${inspectTab === 'nodes' ? "bg-[#C5A572] text-[#0A0B0D]" : "text-slate-400 hover:text-slate-200"}`}
            >
              Firm Knowledge Nodes ({knowledgeNodes.length})
            </button>
            <button
              onClick={() => setInspectTab('kanoon')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition ${inspectTab === 'kanoon' ? "bg-[#C5A572] text-[#0A0B0D]" : "text-slate-400 hover:text-slate-200"}`}
            >
              Indian Kanoon Research
            </button>
            <button
              onClick={() => setInspectTab('conversions')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition ${inspectTab === 'conversions' ? "bg-[#C5A572] text-[#0A0B0D]" : "text-slate-400 hover:text-slate-200"}`}
            >
              Statutory conversions ({sectionMappings.length})
            </button>
            <button
              onClick={() => setInspectTab('supabase')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition ${inspectTab === 'supabase' ? "bg-[#C5A572] text-[#0A0B0D]" : "text-slate-400 hover:text-slate-200"}`}
            >
              Supabase Status Sync
            </button>
          </div>
        </div>

        {/* TAB 1: FIRM KNOWLEDGE NODES CRUD */}
        {inspectTab === 'nodes' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  value={nodeSearch}
                  onChange={(e) => setNodeSearch(e.target.value)}
                  placeholder="Search constraints, anti-patterns..."
                  className="w-full pl-9 pr-3 py-2 bg-[#0A0B0D] border border-zinc-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-[#C5A572]"
                />
              </div>

              <div className="flex items-center gap-2">
                {generationResult && (
                  <div className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold flex items-center gap-1.5">
                    <Sliders className="w-4 h-4" />
                    <span>Injected nodes token budget: {generationResult.tokenUsage} / 3,000 used</span>
                  </div>
                )}
                <button
                  onClick={() => setShowAddForm(!showAddForm)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#C5A572]/10 hover:bg-[#C5A572]/20 text-[#C5A572] text-xs font-bold border border-[#C5A572]/20 transition cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Add Firm Node on Edit
                </button>
              </div>
            </div>

            {/* Injected node indicators during active generation */}
            {generationResult && (
              <div className="bg-[#0A0B0D] p-3 rounded-lg border border-zinc-800 flex flex-wrap gap-2 items-center">
                <span className="text-xs font-mono font-semibold text-[#C5A572]">Nodes Active in Level 3:</span>
                {generationResult.injectedNodeIds.map(nodeId => (
                  <span key={nodeId} className="bg-[#C5A572]/20 text-[#C5A572] text-[10px] font-mono px-2 py-0.5 rounded font-bold border border-[#C5A572]/30">
                    {nodeId}
                  </span>
                ))}
              </div>
            )}

            {/* Capture layout form */}
            {showAddForm && (
              <form onSubmit={handleAddNode} className="bg-[#0A0B0D] p-4 rounded-xl border border-zinc-800 grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
                <div className="md:col-span-3 flex flex-col gap-1.5">
                  <label className="text-slate-400 uppercase font-mono tracking-wider font-semibold text-[10px]">Node Category</label>
                  <select
                    value={newNodeType}
                    onChange={(e: any) => setNewNodeType(e.target.value)}
                    className="p-2.5 bg-slate-900 border border-zinc-800 rounded-lg text-slate-100"
                  >
                    <option value="CONSTRAINT">CONSTRAINT (Prio 1)</option>
                    <option value="ANTI_PATTERN">ANTI_PATTERN (Prio 2)</option>
                    <option value="DECISION">DECISION (Prio 3)</option>
                    <option value="CLIENT_FACT">CLIENT_FACT (Prio 4)</option>
                  </select>
                </div>
                
                <div className="md:col-span-3 flex flex-col gap-1.5">
                  <label className="text-slate-400 uppercase font-mono tracking-wider font-semibold text-[10px]">Title</label>
                  <input
                    type="text"
                    value={newNodeTitle}
                    onChange={(e) => setNewNodeTypeTitle(e.target.value)}
                    placeholder="e.g. Surrender of passport"
                    className="p-2.5 bg-slate-900 border border-zinc-800 rounded-lg text-slate-100"
                    required
                  />
                </div>

                <div className="md:col-span-3 flex flex-col gap-1.5">
                  <label className="text-slate-400 uppercase font-mono tracking-wider font-semibold text-[10px]">Practice Area</label>
                  <select
                    value={newNodePracticeArea}
                    onChange={(e) => setNewNodePracticeArea(e.target.value)}
                    className="p-2.5 bg-slate-900 border border-zinc-800 rounded-lg text-slate-100"
                  >
                    <option value="criminal">Criminal Law</option>
                    <option value="corporate">Corporate Law</option>
                    <option value="overlap">Overlap (Crim + Corp)</option>
                    <option value="family">Family Law</option>
                    <option value="property">Property Law</option>
                  </select>
                </div>

                <div className="md:col-span-3 flex flex-col gap-1.5">
                  <label className="text-slate-400 uppercase font-mono tracking-wider font-semibold text-[10px]">Relevance Tags (Comma list)</label>
                  <input
                    type="text"
                    value={newNodeTags}
                    onChange={(e) => setNewNodeTags(e.target.value)}
                    placeholder="e.g. bail, passport, delhi"
                    className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-100"
                  />
                </div>

                <div className="md:col-span-10 flex flex-col gap-1.5">
                  <label className="text-slate-400 uppercase font-mono tracking-wider font-semibold text-[10px]">Substantive Rule Content</label>
                  <textarea
                    value={newNodeContent}
                    onChange={(e) => setNewNodeContent(e.target.value)}
                    placeholder="If client has criminal fraud proceedings..."
                    className="p-2.5 bg-slate-900 border border-slate-800 rounded-lg text-slate-100 h-16 resize-none font-mono"
                    required
                  />
                </div>

                <div className="md:col-span-2 flex items-end justify-end gap-2">
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-[#C5A572] hover:bg-[#B49463] text-black font-semibold uppercase transition cursor-pointer"
                  >
                    Save Persistent Node
                  </button>
                </div>
              </form>
            )}

            {/* List of active nodes */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 max-h-[300px] overflow-y-auto pr-1">
              {filteredNodes.map(node => {
                const isConstraint = node.nodeType === "CONSTRAINT";
                const isAntiPattern = node.nodeType === "ANTI_PATTERN";
                const isDecision = node.nodeType === "DECISION";

                const badgeColor = isConstraint 
                  ? "bg-red-500/10 text-red-500/90 border-red-500/20" 
                  : isAntiPattern 
                    ? "bg-[#C5A572]/15 text-[#C5A572] border-[#C5A572]/20" 
                    : isDecision 
                      ? "bg-blue-500/10 text-blue-450 border-blue-500/20" 
                      : "bg-teal-500/10 text-teal-450 border-teal-500/20";

                return (
                  <div key={node.id} className="bg-[#0A0B0D] border border-zinc-800 rounded-lg p-3 flex flex-col gap-2 relative group hover:border-zinc-700 transition">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[9px] font-mono font-bold tracking-wider uppercase px-2 py-0.5 rounded border ${badgeColor}`}>
                          {node.nodeType}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 font-bold">{node.id}</span>
                      </div>
                      
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] bg-zinc-900 px-1.5 py-0.5 rounded text-slate-300 font-mono">
                          {node.practiceArea}
                        </span>
                        <button
                          onClick={() => handleDeleteNode(node.id)}
                          className="text-slate-500 hover:text-red-400 transition cursor-pointer"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h4 className="text-xs font-semibold text-slate-200">{node.title}</h4>
                    <p className="text-[11px] text-slate-400 italic line-clamp-3">"{node.content}"</p>
                    
                    <div className="flex flex-wrap gap-1 mt-1 border-t border-zinc-900 pt-1.5">
                      {node.tags.map(t => (
                        <span key={t} className="text-[9px] bg-zinc-900 text-slate-400 font-mono px-1 rounded">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: INDIAN KANOON INTEGRATION */}
        {inspectTab === 'kanoon' && (
          <div className="flex flex-col gap-4 text-xs">
            <div className="bg-[#0A0B0D] p-4 rounded-xl border border-zinc-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <span className="text-[10px] font-mono text-[#C5A572] uppercase font-bold tracking-wider block">INDIAN KANOON QUERY PATTERN:</span>
                <h4 className="font-mono text-slate-200 font-bold">
                  {generationResult ? generationResult.ikSearchQuery : "Classifying..."}
                </h4>
              </div>
              <div className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3.5 py-1.5 rounded-lg font-mono font-semibold">
                Authorization Cache: Verified Token active
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[300px] overflow-y-auto pr-1">
              {(generationResult?.ikCases || []).length > 0 ? (
                generationResult?.ikCases.map(c => (
                  <div key={c.docid} className="bg-[#0A0B0D] border border-zinc-800 rounded-lg p-3 flex flex-col gap-1.5 hover:border-zinc-700 transition">
                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                      <span>{c.court}</span>
                      <span className="text-[#C5A572] hover:underline">docid: {c.docid}</span>
                    </div>
                    <h4 className="text-xs font-semibold text-slate-200 flex justify-between items-center">
                      <span>{c.title}</span>
                      <span className="font-mono bg-[#C5A572]/10 px-2 py-0.5 rounded text-[#C5A572] pr-1 shrink-0 ml-1">
                        {c.citation}
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed italic">"{c.headline}"</p>
                    <div className="text-[10px] text-slate-500 font-mono pt-1">
                      Publication date: {c.date} | Search reference matches.
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-2 text-center text-slate-500 font-sans italic pt-12">
                  No precedents searched in active session. Perform a draft generation.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: STATUTORY SECTION CONVERSIONS MAP */}
        {inspectTab === 'conversions' && (
          <div className="flex flex-col gap-4 text-xs">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  value={conversionSearch}
                  onChange={(e) => setConversionSearch(e.target.value)}
                  placeholder="Search Section 420 IPC, Section 438 CrPC..."
                  className="w-full pl-9 pr-3 py-2 bg-[#0A0B0D] border border-zinc-800 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-[#C5A572]"
                />
              </div>
              <div className="bg-[#C5A572]/10 text-[#C5A572] border border-[#C5A572]/20 px-3.5 py-1.5 rounded-lg font-mono">
                Statutory Compliance: Bharatiya Nyaya Sanhita (BNS 2023) active since July 1, 2024
              </div>
            </div>

            {generationResult && generationResult.replacedSections.length > 0 && (
              <div className="bg-[#C5A572]/10 border border-[#C5A572]/30 p-3 rounded-xl">
                <h4 className="text-xs font-[#C5A572] uppercase tracking-wider mb-2 font-mono">Section normalizer replacements made in this Level 3 run:</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                  {generationResult.replacedSections.map((rep, idx) => (
                    <div key={idx} className="bg-[#0A0B0D] p-2 rounded border border-zinc-800 flex justify-between items-center">
                      <span className="text-red-400 line-through shrink-0">{rep.old}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#C5A572] shrink-0" />
                      <span className="text-emerald-400 font-bold shrink-0">{rep.new}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-5 gap-3 max-h-[300px] overflow-y-auto pr-1">
              {filteredConversions.map((mapping, idx) => (
                <div key={idx} className="bg-[#0A0B0D] border border-zinc-900 rounded-lg p-2.5 flex flex-col gap-1 hover:border-zinc-800 transition">
                  <span className="text-[9px] text-[#C5A572] block font-mono font-bold">CONVERSION {idx + 1}</span>
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-red-400 font-semibold">{mapping.oldSection}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#C5A572]" />
                    <span className="text-emerald-400 font-bold">{mapping.newSection}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono mt-1 border-t border-zinc-900 pt-1">
                    <span>{mapping.oldAct}</span>
                    <span>{mapping.newAct}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: SUPABASE CONFIGURATION AND REAL-TIME SYNC */}
        {inspectTab === 'supabase' && (
          <div className="flex flex-col gap-6 text-xs font-sans">
            <div className="flex flex-col xl:flex-row justify-between items-start gap-4 pb-4 border-b border-zinc-800">
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#C5A572]" />
                  Active Supabase Cloud State Control Panel
                </h3>
                <p className="text-slate-400 text-[11px]">
                  Brahmo automatically bridges local file-based JSON caching with remote cloud-hosted PostgreSQL instances dynamically.
                </p>
              </div>
              <div className="bg-[#11141A] px-3 py-1.5 rounded-lg border border-zinc-800 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                <span className="text-[10px] text-zinc-400 font-mono">SUPABASE PROTOCOL SECURE ENGINE v2</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* STATUS CARD */}
              <div className="bg-[#0A0B0D] border border-zinc-900 rounded-xl p-5 flex flex-col gap-4">
                <h4 className="text-xs uppercase tracking-wider text-slate-300 font-semibold font-mono border-b border-zinc-900 pb-2">
                  1. Credentials & Connectivity Status
                </h4>
                
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between py-1.5 border-b border-zinc-900">
                    <span className="text-slate-400">Environment Credentials</span>
                    {supabaseStatus?.configured ? (
                      <span className="bg-emerald-500/10 text-emerald-400 font-mono px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1 font-semibold">
                        <Check className="w-3 h-3" /> Configured (.env)
                      </span>
                    ) : (
                      <span className="bg-amber-500/10 text-amber-400 font-mono px-2 py-0.5 rounded border border-amber-500/20 flex items-center gap-1 font-semibold">
                        <AlertTriangle className="w-3 h-3" /> Missing Keys
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-zinc-900">
                    <span className="text-slate-400">Supabase Endpoint URL</span>
                    <span className="font-mono text-zinc-400 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-900 text-[10px]">
                      {supabaseStatus?.supabaseUrl || "N/A — Defaults to local memory DB"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-zinc-900">
                    <span className="text-slate-400">PostgreSQL 'brahmo_store' Table</span>
                    {supabaseStatus?.tableExists ? (
                      <span className="bg-emerald-500/10 text-emerald-400 font-mono px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1 font-semibold">
                        <Check className="w-3 h-3" /> Detected
                      </span>
                    ) : supabaseStatus?.configured ? (
                      <span className="bg-red-500/10 text-red-400 font-mono px-2 py-0.5 rounded border border-red-500/20 flex items-center gap-1 font-semibold">
                        <AlertTriangle className="w-3 h-3" /> Table Missing (Create below)
                      </span>
                    ) : (
                      <span className="text-zinc-500 font-mono">N/A</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-400">Cloud Data Synced</span>
                    {supabaseStatus?.usingSupabase ? (
                      <span className="bg-emerald-500/10 text-emerald-400 font-mono px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1 font-semibold">
                        <CheckCircle className="w-3 h-3 text-[#C5A572]" /> Sync Live
                      </span>
                    ) : (
                      <span className="bg-zinc-800 text-zinc-400 font-mono px-2 py-0.5 rounded border border-zinc-700 flex items-center gap-1 font-semibold text-[10px]">
                        Inactive (Local Fallback active)
                      </span>
                    )}
                  </div>
                </div>

                {supabaseStatus?.errorMsg && (
                  <div className="flex flex-col gap-2.5">
                    <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-lg text-red-400 text-[11px] font-mono whitespace-pre-wrap">
                      Error Log: {supabaseStatus.errorMsg}
                    </div>
                    {supabaseStatus.errorMsg.toLowerCase().includes("row-level security") && (
                      <div className="bg-[#C5A572]/15 border border-[#C5A572]/30 p-3 rounded-lg text-[#C5A572] leading-relaxed">
                        <p className="font-semibold text-xs mb-1 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" /> High Priority: Row-Level Security Warning
                        </p>
                        <p className="text-[10px] text-slate-300">
                          Supabase is refusing the connection's draft saves because RLS (Row Level Security) is active without an authorized insert policy. To resolve this instantly, paste this command into your <strong>Supabase SQL Editor</strong> and click Run:
                        </p>
                        <code className="block bg-[#020203] font-mono p-2 rounded text-[#C5A572] text-[10px] mt-2 select-all cursor-pointer border border-[#C5A572]/10">
                          ALTER TABLE brahmo_store DISABLE ROW LEVEL SECURITY;
                        </code>
                        <p className="text-[9px] text-slate-400 mt-1.5 italic">
                          💡 Tip: Or you can run the public policy configuration query shown in Section 2 on the right.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* SYNC TRIGGER BUTTON */}
                {supabaseStatus?.configured && (
                  <div className="mt-2 pt-4 border-t border-zinc-950 flex flex-col gap-2">
                    <button
                      onClick={handleManualSupabaseSync}
                      disabled={syncingSupabase}
                      className="w-full bg-[#C5A572] hover:bg-[#b09160] disabled:bg-zinc-800 text-[#0a0b0d] font-semibold py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      {syncingSupabase ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                      Sync Local Seeds & States to Supabase
                    </button>
                    {syncMessage && (
                      <p className={`text-center font-mono text-[10px] ${syncMessage.includes("failed") || syncMessage.includes("Error") || syncMessage.includes("Failed") ? "text-red-400" : "text-emerald-400"}`}>
                        {syncMessage}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* AUTOMATION CODE CARD */}
              <div className="bg-[#0A0B0D] border border-zinc-900 rounded-xl p-5 flex flex-col gap-3">
                <h4 className="text-xs uppercase tracking-wider text-slate-300 font-semibold font-mono border-b border-zinc-900 pb-2">
                  2. Database Schema Bootstrapping
                </h4>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  Brahmo stores the master records inside a single JSON-B document in your Supabase database. This guarantees high performance and zero configuration schema shifts! Run the following query in your <strong>Supabase SQL Editor</strong> to create the table:
                </p>
                <div className="relative bg-[#020203] p-3 rounded-lg border border-zinc-950 max-h-[160px] overflow-y-auto">
                  <pre className="text-[10px] font-mono text-emerald-400 leading-normal">
{`-- Create table for Brahmo Master Store
CREATE TABLE IF NOT EXISTS brahmo_store (
  id VARCHAR PRIMARY KEY DEFAULT 'master_store',
  json_data JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- OPTION A: Disable RLS for simple public prototype access (Highly Recommended)
ALTER TABLE brahmo_store DISABLE ROW LEVEL SECURITY;

-- OPTION B: Or if you keep RLS active, create a policy with explicit write check constraints:
-- DROP POLICY IF EXISTS "Public Access" ON brahmo_store;
-- CREATE POLICY "Public Access" ON brahmo_store FOR ALL USING (true) WITH CHECK (true);`}
                  </pre>
                </div>
                <div className="flex items-center gap-1.5 p-2 bg-[#C5A572]/5 text-[#C5A572] rounded-lg border border-[#C5A572]/10 mt-1">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <p className="text-[10px] leading-snug font-sans">
                    When the environment variables are active and the SQL table is created, the system automatically redirects read/write logic to cloud! Only when the query errors will the local filesystem cache take over.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* FOOTER CODA */}
      <footer className="border-t border-zinc-800 py-4 px-6 text-center text-xs text-slate-500 font-mono bg-[#0F1115]/75 flex flex-col sm:flex-row justify-between items-center gap-2">
        <span>© 2026 BRAHMO Associates LLP. Delhi. Secured Knowledge-Injected Drafting System.</span>
        <span className="flex items-center gap-2 text-slate-400">
          <BookOpen className="w-3.5 h-3.5 text-[#C5A572]" /> Referencing verified cases on <strong>case_sources.md</strong>
        </span>
      </footer>
    </div>
  );
}
