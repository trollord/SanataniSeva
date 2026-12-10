import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { checkCategoryChoice, revalidateDirectoryContacts } from "@/lib/directory-categories";
import { HIRANANDANI_LOCALITIES } from "@/lib/constants";
import { parsePhone } from "@/lib/phone";

/**
 * The public "Add contact" form on /community. Open to anyone, no sign-in, and
 * published straight away: a provider listing themselves should not wait on a
 * review. Admins correct or remove entries afterwards from /admin/community.
 * Limits match POST /api/admin/community so the shared form cannot pass one
 * and fail the other.
 */
const submitSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  phones: z
    .array(
      z
        .string()
        .trim()
        .transform((v, ctx) => {
          const parsed = parsePhone(v);
          if (!parsed.valid) {
            // Surfaces the specific reason ("…has 9 digits") rather than a
            // generic rejection, so the submitter can see what to fix.
            ctx.addIssue({ code: "custom", message: parsed.reason ?? "Enter a valid phone number" });
            return z.NEVER;
          }
          return parsed.display;
        })
    )
    .min(1, "At least one phone number is required")
    .max(5, "At most five numbers"),
  // Both checked against the database after parsing
  category: z.string().trim().min(1, "Pick a category"),
  subcategoryId: z.string().min(1).nullable().optional(),
  service: z.string().trim().min(2, "Describe the service").max(200),
  locality: z.string().refine((v) => (HIRANANDANI_LOCALITIES as readonly string[]).includes(v), {
    message: "Pick a valid locality",
  }),
  address: z.string().trim().max(200).optional().default(""),
  contactPerson: z.string().trim().max(80).nullable().optional(),
  hours: z.string().trim().max(100).optional().default(""),
  whatsapp: z.boolean().default(false),
  /** Honeypot: hidden from people, filled in by form-stuffing bots. */
  website: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const parsed = submitSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { website, contactPerson, ...rest } = parsed.data;
  // Looks like success to the bot, so it has no reason to try again
  if (website) return NextResponse.json({ id: null }, { status: 201 });

  const categoryError = await checkCategoryChoice(rest.category, rest.subcategoryId);
  if (categoryError) {
    return NextResponse.json({ error: categoryError }, { status: 400 });
  }

  try {
    const contact = await prisma.communityContact.create({
      data: { ...rest, contactPerson: contactPerson || null, status: "ACTIVE" },
      select: { id: true },
    });
    revalidateDirectoryContacts();
    return NextResponse.json({ id: contact.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
export async function GET() {
  const contacts = await prisma.communityContact.findMany({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      contactPerson: true,
      category: true,
      subcategoryId: true,
      service: true,
      phones: true,
      whatsapp: true,
      locality: true,
      address: true,
      hours: true,
      tags: true,
      verified: true,
      createdAt: true,
    },
  });
  return NextResponse.json({ contacts });
}
