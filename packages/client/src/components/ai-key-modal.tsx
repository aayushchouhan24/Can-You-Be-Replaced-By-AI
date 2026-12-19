import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { PROVIDERS, loadAiKey, saveAiKey } from "@/lib/ai-key";

const field = "w-full rounded-xl border-2 border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-[var(--fun-blue)]";

export function AiKeyModal() {
  const { isAiKeyOpen, setAiKeyOpen } = useAnalyzerStore();
  const [provider, setProvider] = useState(0);
  const [baseUrl, setBaseUrl] = useState(PROVIDERS[0].baseUrl);
  const [model, setModel] = useState(PROVIDERS[0].model);
  const [apiKey, setApiKey] = useState("");

  useEffect(() => {
    if (!isAiKeyOpen) return;
    const saved = loadAiKey();
    const i = saved ? PROVIDERS.findIndex((p) => p.baseUrl === saved.baseUrl) : 0;
    setProvider(i < 0 ? PROVIDERS.length : i);
    setBaseUrl(saved?.baseUrl ?? PROVIDERS[0].baseUrl);
    setModel(saved?.model ?? PROVIDERS[0].model);
    setApiKey(saved?.apiKey ?? "");
  }, [isAiKeyOpen]);

  const pick = (i: number) => {
    setProvider(i);
    if (PROVIDERS[i]) { setBaseUrl(PROVIDERS[i].baseUrl); setModel(PROVIDERS[i].model); }
  };

  const save = () => {
    saveAiKey(apiKey.trim() ? { baseUrl: baseUrl.trim(), apiKey: apiKey.trim(), model: model.trim() } : null);
    setAiKeyOpen(false);
  };

  const keyUrl = PROVIDERS[provider]?.keyUrl;

  return (
    <Dialog open={isAiKeyOpen} onOpenChange={setAiKeyOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white"><KeyRound className="w-5 h-5" /> AI key</DialogTitle>
          <DialogDescription>
            The analysis runs on your own AI account. Your key stays in this browser and is sent only with an analysis; the server never stores it.
          </DialogDescription>
        </DialogHeader>

        <label className="grid gap-1 text-xs font-bold text-slate-300">
          Provider
          <select className={field} value={provider} onChange={(e) => pick(Number(e.target.value))}>
            {PROVIDERS.map((p, i) => <option key={p.name} value={i} className="text-black">{p.name}</option>)}
            <option value={PROVIDERS.length} className="text-black">Other (OpenAI-compatible)</option>
          </select>
        </label>
        {provider === PROVIDERS.length && (
          <label className="grid gap-1 text-xs font-bold text-slate-300">
            API base URL
            <input className={field} value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://…/v1" />
          </label>
        )}
        <label className="grid gap-1 text-xs font-bold text-slate-300">
          Model
          <input className={field} value={model} onChange={(e) => setModel(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-bold text-slate-300">
          API key
          <input className={field} type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Paste your key" />
        </label>
        {keyUrl && (
          <a href={keyUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-[var(--fun-blue)] hover:underline">
            Get a key from {PROVIDERS[provider].name}
          </a>
        )}

        <div className="flex justify-end gap-2">
          {loadAiKey() && <Button variant="ghost" onClick={() => { saveAiKey(null); setApiKey(""); }}>Remove key</Button>}
          <Button onClick={save}>Save</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
