
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export async function getOrCreateUser() {
  // Retrieve the authenticated Clerk user.
  const { userId } = await auth();

  // Prevent unauthenticated access.
  if (!userId) {
    redirect("/sign-in");
  }

  // Find the existing database user or create one.
  const user = await prisma.user.upsert({
    where: {
      clerkUserId: userId,
    },
    update: {},
    create: {
      clerkUserId: userId,
    },
  });

  return user;
}
