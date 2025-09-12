import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/session";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { name, class: klass } = await req.json();
  if (!name || !klass) {
    return NextResponse.json({ error: "Name and class required" }, { status: 400 });
  }
  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const created = await prisma.character.create({
    data: {
      name,
      class: klass,
      userId: user.id,
      isActive: true,
    },
  });

  return NextResponse.json({ ok: true, character: created });
}
