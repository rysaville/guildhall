"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const CLASSES = ["Fighter", "Rogue", "Mage"];

export default function NewCharacterPage() {
  const r = useRouter();
  const [name, setName] = useState("");
  const [klass, setKlass] = useState(CLASSES[0]);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr(null);
    const res = await fetch("/api/characters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, class: klass }),
    });
    setLoading(false);
    if (!res.ok) {
      const j = await res.json();
      setErr(j.error ?? "Failed to create");
      return;
    }
    r.push("/");
  }

  return (
    <div className="max-w-md mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">Create Character</h1>
      <form onSubmit={onSubmit} className="space-y-3">
        <input className="w-full border rounded p-2" placeholder="Name"
               value={name} onChange={e=>setName(e.target.value)} />
        <select className="w-full border rounded p-2"
                value={klass} onChange={e=>setKlass(e.target.value)}>
          {CLASSES.map(c => <option key={c}>{c}</option>)}
        </select>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button disabled={loading} className="w-full rounded bg-black text-white py-2">
          {loading ? "Creating..." : "Create"}
        </button>
      </form>
    </div>
  );
}
