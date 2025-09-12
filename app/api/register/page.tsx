"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const r = useRouter();
  const [form, setForm] = useState({ email: "", name: "", password: "" });
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr(null);
    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setLoading(false);
    if (!res.ok) {
      const j = await res.json();
      setErr(j.error ?? "Failed");
      return;
    }
    r.push("/login");
  }

  return (
    <div className="max-w-md mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">Create account</h1>
      <form onSubmit={onSubmit} className="space-y-3">
        <input className="w-full border rounded p-2" placeholder="Email"
               value={form.email} onChange={e=>setForm({...form, email: e.target.value})}/>
        <input className="w-full border rounded p-2" placeholder="Name (optional)"
               value={form.name ?? ""} onChange={e=>setForm({...form, name: e.target.value})}/>
        <input className="w-full border rounded p-2" type="password" placeholder="Password"
               value={form.password} onChange={e=>setForm({...form, password: e.target.value})}/>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button disabled={loading} className="w-full rounded bg-black text-white py-2">
          {loading ? "Creating..." : "Create account"}
        </button>
      </form>
    </div>
  );
}
