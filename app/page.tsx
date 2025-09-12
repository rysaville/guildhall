import Link from "next/link";
import { auth } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export default async function HomePage() {
  const session = await auth();

  if (!session?.user?.email) {
    return (
      <main className="max-w-xl mx-auto p-6">
        <h1 className="text-3xl font-bold mb-2">Guild Hall</h1>
        <p className="mb-4">Welcome, adventurer. Please sign in or create an account.</p>
        <div className="flex gap-3">
          <Link className="underline" href="/login">Sign in</Link>
          <Link className="underline" href="/register">Create account</Link>
        </div>
      </main>
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { characters: true },
  });

  const active = user?.characters.find(c => c.isActive) ?? null;

  return (
    <main className="max-w-xl mx-auto p-6 space-y-4">
      <h1 className="text-3xl font-bold">Guild Hall</h1>
      {active ? (
        <div className="border rounded p-4">
          <h2 className="text-xl font-semibold">Active Character</h2>
          <p>{active.name} — {active.class} (Lv {active.level})</p>
        </div>
      ) : (
        <div className="border rounded p-4">
          <p>No active character.</p>
          <Link className="underline" href="/characters/new">Create one →</Link>
        </div>
      )}
      <nav className="flex gap-4 text-gray-500">
        <span className="line-through">Dungeons (soon)</span>
        <span className="line-through">Bazaar (soon)</span>
      </nav>
    </main>
  );
}
