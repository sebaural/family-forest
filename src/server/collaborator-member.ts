import "server-only";
import type { CollabRole, Prisma, User } from "@prisma/client";
import { accountName, joinName, type ACCOUNT_NAME_SELECT } from "@/lib/person-name";
import { logActivity } from "@/server/activity";

/** The profile details an account shares with its linked members. */
export const PROFILE_DETAILS_SELECT = {
  birthDate: true,
  birthPlace: true,
  bio: true,
  gender: true,
} satisfies Prisma.UserSelect;
export type ProfileDetails = Pick<User, keyof typeof PROFILE_DETAILS_SELECT>;

/** The members that are this user, in the trees they can open. */
export const ownMembersWhere = (userId: string) =>
  ({
    userId,
    tree: { OR: [{ ownerId: userId }, { collaborators: { some: { userId, approvedAt: { not: null } } } }] },
  }) satisfies Prisma.MemberWhereInput;

/**
 * Makes sure a collaborator has a person node in the tree, so they show on the
 * canvas and can be linked by relationships. Idempotent:
 *  - already linked (Member.userId) → nothing;
 *  - exactly one unlinked member with the same first and last name, and no
 *    different middle name → link it, filling its blank details from the profile;
 *  - otherwise → create a new member with the profile's details.
 * The member's role is set to the account's role, so the two always agree.
 * Returns true when the tree's members changed.
 */
export async function ensureCollaboratorMember(
  tx: Prisma.TransactionClient,
  treeId: string,
  user: { id: string; email: string } & Pick<User, keyof typeof ACCOUNT_NAME_SELECT> & ProfileDetails,
  role: CollabRole,
): Promise<boolean> {
  const linked = await tx.member.findFirst({ where: { treeId, userId: user.id }, select: { id: true } });
  if (linked) {
    await tx.member.update({ where: { id: linked.id }, data: { role } });
    return false;
  }

  const parts = accountName(user);
  // Without a name, the email's local part stands in for the first name.
  const firstName = parts.firstName || user.email.split("@")[0] || user.email;
  const { middleName, lastName } = parts;
  const sameName = await tx.member.findMany({
    where: {
      treeId,
      userId: null,
      firstName: { equals: firstName, mode: "insensitive" },
      lastName: { equals: lastName, mode: "insensitive" },
      ...(middleName && {
        OR: [{ middleName: null }, { middleName: { equals: middleName, mode: "insensitive" as const } }],
      }),
    },
    select: { id: true, middleName: true, ...PROFILE_DETAILS_SELECT },
    take: 2,
  });

  const fullName = joinName({ firstName, middleName, lastName });
  const { birthDate, birthPlace, bio, gender } = user;
  if (sameName.length === 1) {
    const [match] = sameName;
    await tx.member.update({
      where: { id: match.id },
      data: {
        userId: user.id,
        role,
        middleName: match.middleName ?? middleName,
        birthDate: match.birthDate ?? birthDate,
        birthPlace: match.birthPlace ?? birthPlace,
        bio: match.bio ?? bio,
        gender: match.gender ?? gender,
      },
    });
    return false;
  }

  await tx.member.create({ data: { treeId, firstName, middleName, lastName, birthDate, birthPlace, bio, gender, userId: user.id, role } });
  await logActivity(tx, {
    treeId,
    actorId: user.id,
    action: "MEMBER_ADDED",
    description: `${fullName} joined the tree`,
  });
  return true;
}
