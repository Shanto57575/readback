import { Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useMenuChange } from "@/api/menu";
import { Button } from "@/components/ui/button";

// Replaces the whole menu with a JSON file in the MenuImportSchema format (one transaction).
export function ImportMenuButton() {
  const input = useRef<HTMLInputElement>(null);
  const change = useMenuChange();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    let body: unknown;
    try {
      body = JSON.parse(await file.text());
    } catch {
      setMessage({ ok: false, text: `${file.name} is not valid JSON.` });
      return;
    }
    change.mutate(
      { method: "POST", path: "/import", body },
      {
        onSuccess: () => setMessage({ ok: true, text: `Imported ${file.name}.` }),
        onError: (error) => setMessage({ ok: false, text: error.message }),
      },
    );
    if (input.current) input.current.value = "";
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="Menu file"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      <Button variant="outline" disabled={change.isPending} onClick={() => input.current?.click()}>
        <Upload aria-hidden="true" />
        Import menu JSON
      </Button>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>
          {message.text}
        </p>
      )}
    </div>
  );
}
