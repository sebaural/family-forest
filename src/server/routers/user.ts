import { TRPCError } from "@trpc/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { configuredOAuthProviders } from "@/lib/auth.config";
import { db } from "@/lib/db";
import { userPictureOrDefault } from "@/lib/user-picture";
import { ONBOARDING_COMPLETE } from "@/lib/onboarding";
import { PASSWORD_MIN_LENGTH } from "@/lib/password-policy";
import { PHOTO_MAX_BYTES, PHOTO_TYPES, type PhotoContentType } from "@/lib/photo";
import { ACCOUNT_NAME_SELECT, accountName, joinName } from "@/lib/person-name";
import { getPlan, getPlanLimits } from "@/lib/plan-limits";
import { avatarPrefix, createPhotoUploadUrl, deletePhotoByUrl } from "@/lib/r2";
import { broadcastTreeEvent } from "@/lib/realtime";
import { deleteUserCompletely } from "@/server/account-delete";
import { getAccountStatus, isReadOnly } from "@/server/account-status";
import { actorLabel, logActivity, memberLabel } from "@/server/activity";
import {
  ownMembersWhere,
  PROFILE_DETAILS_SELECT,
  type ProfileDetails,
} from "@/server/collaborator-member";
import { optimiseAvatar } from "@/server/photo-optimise";
import { linkedGenders } from "@/server/linked-gender";
import { protectedProcedure, router } from "@/server/trpc";


const profileSelect = {
  id: true,
  ...ACCOUNT_NAME_SELECT,
  email: true,
  image: true,
  avatarUrl: true,
  ...PROFILE_DETAILS_SELECT,
  password: true,
  digestEnabled: true,
  inviteAcceptedNotify: true,
  onboardingStep: true,
  accounts: { select: { provider: true } },
  _count: { select: { trees: true } },
} as const;

export const userRouter = router({
  /** The caller's own plan name, and the limits that apply to them. */
  plan: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const [plan, limits] = await Promise.all([getPlan(userId), getPlanLimits(userId)]);
    return { plan, ...limits };
  }),

  /** The caller's profile, for the nav, settings and onboarding. */
  me: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;
    const [user, ownMembers, genders] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: userId }, select: profileSelect }),
      db.member.findMany({
        where: ownMembersWhere(userId),
        select: PROFILE_DETAILS_SELECT,
        orderBy: { createdAt: "asc" },
      }),
      linkedGenders([userId]),
    ]);
    // Details not set on the account yet show what their own person in a tree has.
    const fromTrees = <K extends keyof ProfileDetails>(key: K) =>
      ownMembers.find((member) => member[key] !== null)?.[key] ?? null;
    const { password, accounts, image, avatarUrl, _count, ...rest } = user;
    return {
      ...rest,
      ...accountName(user),
      birthDate: rest.birthDate ?? fromTrees("birthDate"),
      birthPlace: rest.birthPlace ?? fromTrees("birthPlace"),
      bio: rest.bio ?? fromTrees("bio"),
      gender: rest.gender ?? fromTrees("gender"),
      /** What to show: the uploaded avatar, else the OAuth provider's picture, else a default avatar. */
      avatar: userPictureOrDefault({ avatarUrl, image }, genders.get(user.id)),
      hasUploadedAvatar: avatarUrl !== null,
      hasPassword: password !== null,
      /** Owns at least one tree, so the weekly digest applies to them. */
      ownsTree: _count.trees > 0,
      /** Linked providers that are still configured for sign-in. */
      providers: Array.from(new Set(accounts.map((account) => account.provider))).filter((provider) =>
        configuredOAuthProviders.some((configured) => configured.id === provider),
      ),
      /** Where the account is in its free year, for the expiry banner. */
      account: await getAccountStatus(ctx.session.user.id),
    };
  }),

  avatarUploadUrl: protectedProcedure
    .input(
      z.object({
        contentType: z.enum(Object.keys(PHOTO_TYPES) as [PhotoContentType, ...PhotoContentType[]]),
        size: z.number().int().positive().max(PHOTO_MAX_BYTES, "Pictures must be 5 MB or smaller"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const signed = await createPhotoUploadUrl({
        folder: { userId: ctx.session.user.id },
        contentType: input.contentType,
        size: input.size,
      });
      if (!signed) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Picture uploads aren't configured" });
      }
      return signed;
    }),

  /**
   * Saves the caller's own profile; every account may, whatever its tree roles.
   * Only the fields sent change, and null clears one. The name and details are
   * copied to the caller's own (linked) member in each tree they can open, except
   * locked trees. A new avatarUrl must be an upload from
   * avatarUploadUrl: it's resized to 128 × 128 WebP, and the previous avatar is
   * deleted. avatarUrl: null removes the avatar.
   */
  updateProfile: protectedProcedure
    .input(
      z
        .object({
          firstName: z.string().trim().min(1, "Enter a first name").max(100).optional(),
          middleName: z.string().trim().max(100).nullable().optional(),
          lastName: z.string().trim().min(1, "Enter a last name").max(100).optional(),
          avatarUrl: z.url().max(500).nullable().optional(),
          birthDate: z.iso
            .datetime()
            // A day of slack: "today" starts earlier in time zones ahead of UTC.
            .refine((value) => new Date(value).getTime() <= Date.now() + 86_400_000, {
              message: "Date of birth can't be in the future",
            })
            .nullable()
            .optional(),
          birthPlace: z.string().trim().max(200).nullable().optional(),
          bio: z.string().trim().max(2000).nullable().optional(),
          gender: z.enum(["MALE", "FEMALE"]).nullable().optional(),
        })
        .refine((value) => Object.values(value).some((field) => field !== undefined), {
          message: "Nothing to update",
        }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const current = await db.user.findUniqueOrThrow({
        where: { id: userId },
        select: { avatarUrl: true, ...ACCOUNT_NAME_SELECT },
      });

      let avatarUrl: string | null | undefined;
      if (input.avatarUrl === null) {
        avatarUrl = null;
      } else if (input.avatarUrl !== undefined) {
        const prefix = avatarPrefix(userId);
        if (!prefix || !input.avatarUrl.startsWith(prefix)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid picture" });
        }
        avatarUrl = await optimiseAvatar(userId, input.avatarUrl);
        if (!avatarUrl) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "That file couldn't be read as a picture. Try a JPEG, PNG or WebP.",
          });
        }
      }

      const details = {
        birthDate: input.birthDate && new Date(input.birthDate),
        // An emptied text field clears it.
        birthPlace: input.birthPlace === undefined ? undefined : input.birthPlace || null,
        bio: input.bio === undefined ? undefined : input.bio || null,
        gender: input.gender,
      };
      const nameChanges = {
        firstName: input.firstName,
        middleName: input.middleName === undefined ? undefined : input.middleName || null,
        lastName: input.lastName,
      };
      const memberData = { ...details, ...nameChanges };
      // The account stores every part plus the full name, so they always agree.
      const renamed = Object.values(nameChanges).some((part) => part !== undefined);
      const before = accountName(current);
      const parts = {
        firstName: nameChanges.firstName ?? before.firstName,
        middleName: nameChanges.middleName === undefined ? before.middleName : nameChanges.middleName,
        lastName: nameChanges.lastName ?? before.lastName,
      };
      const accountNameData = renamed && { ...parts, lastName: parts.lastName || null, name: joinName(parts) };
      const syncMembers = Object.values(memberData).some((field) => field !== undefined);
      const ownMembers = syncMembers
        ? await db.member.findMany({
            where: ownMembersWhere(userId),
            select: { id: true, treeId: true, tree: { select: { ownerId: true } } },
          })
        : [];
      // A tree whose owner's free year is over is read-only for everyone.
      const locked = await Promise.all(ownMembers.map(({ tree }) => isReadOnly(tree.ownerId)));
      const toUpdate = ownMembers.filter((_, index) => !locked[index]);
      const actor = toUpdate.length ? await actorLabel(userId) : "";

      await db.$transaction(async (tx) => {
        await tx.user.update({ where: { id: userId }, data: { ...accountNameData, avatarUrl, ...details } });
        for (const { id, treeId } of toUpdate) {
          const member = await tx.member.update({ where: { id }, data: memberData });
          await logActivity(tx, {
            treeId,
            actorId: userId,
            action: "MEMBER_UPDATED",
            description: `${actor} updated their own details (${memberLabel(member)})`,
          });
        }
      });
      await Promise.all(toUpdate.map(({ treeId }) => broadcastTreeEvent(treeId, "members_changed")));
      if (avatarUrl !== undefined && current.avatarUrl && current.avatarUrl !== avatarUrl) {
        await deletePhotoByUrl(current.avatarUrl);
      }
      if (avatarUrl !== undefined && avatarUrl !== current.avatarUrl) {
        // Trees show this picture on the user's linked members and in their people
        // lists (Share): refresh any that are open.
        const [linked, owned, shared] = await Promise.all([
          db.member.findMany({ where: { userId }, select: { treeId: true }, distinct: ["treeId"] }),
          db.familyTree.findMany({ where: { ownerId: userId }, select: { id: true } }),
          db.treeCollaborator.findMany({ where: { userId }, select: { treeId: true } }),
        ]);
        await Promise.all([
          ...linked.map(({ treeId }) => broadcastTreeEvent(treeId, "members_changed")),
          ...[...owned.map((tree) => tree.id), ...shared.map((row) => row.treeId)].map((treeId) =>
            broadcastTreeEvent(treeId, "access_changed"),
          ),
        ]);
      }
      return { ok: true as const };
    }),

  changePassword: protectedProcedure
    .input(
      z
        .object({
          currentPassword: z.string().min(1, "Enter your current password").max(200),
          newPassword: z
            .string()
            .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
            .max(200),
          confirmPassword: z.string(),
        })
        .refine((value) => value.newPassword === value.confirmPassword, {
          message: "The new passwords don't match",
          path: ["confirmPassword"],
        }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const user = await db.user.findUniqueOrThrow({
        where: { id: userId },
        select: { password: true },
      });
      if (!user.password) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This account signs in with a provider and has no password",
        });
      }
      if (!(await bcrypt.compare(input.currentPassword, user.password))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Your current password is incorrect" });
      }

      const hash = await bcrypt.hash(input.newPassword, 12);
      const { count } = await db.$transaction(async (tx) => {
        await tx.user.update({ where: { id: userId }, data: { password: hash } });
        // Every other device must sign in again with the new password.
        return tx.userSession.updateMany({
          where: { userId, revokedAt: null, id: { not: ctx.session.user.sid } },
          data: { revokedAt: new Date() },
        });
      });
      return { signedOutSessions: count };
    }),

  /**
   * Gives an account that has only signed in with a provider its first password,
   * so it can sign in with email and password. Refused once a password exists:
   * changing one goes through `changePassword`, which checks the current one.
   */
  setPassword: protectedProcedure
    .input(
      z
        .object({
          newPassword: z
            .string()
            .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
            .max(200),
          confirmPassword: z.string(),
        })
        .refine((value) => value.newPassword === value.confirmPassword, {
          message: "The new passwords don't match",
          path: ["confirmPassword"],
        }),
    )
    .mutation(async ({ ctx, input }) => {
      const hash = await bcrypt.hash(input.newPassword, 12);
      // Only sets it while it is still null, so two requests can't race past the check.
      const { count } = await db.user.updateMany({
        where: { id: ctx.session.user.id, password: null },
        data: { password: hash },
      });
      if (count === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This account already has a password. Change it instead.",
        });
      }
      return { ok: true as const };
    }),

  /** The caller's active sessions, newest activity first. */
  sessions: protectedProcedure.query(async ({ ctx }) => {
    const rows = await db.userSession.findMany({
      where: { userId: ctx.session.user.id, revokedAt: null },
      orderBy: { lastSeenAt: "desc" },
      select: { id: true, userAgent: true, ip: true, createdAt: true, lastSeenAt: true },
      take: 50,
    });
    return rows.map((row) => ({ ...row, current: row.id === ctx.session.user.sid }));
  }),

  revokeSession: protectedProcedure
    .input(z.object({ sessionId: z.cuid() }))
    .mutation(async ({ ctx, input }) => {
      if (input.sessionId === ctx.session.user.sid) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Use Sign out to end this session" });
      }
      const { count } = await db.userSession.updateMany({
        where: { id: input.sessionId, userId: ctx.session.user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (count === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
      return { ok: true as const };
    }),

  updateNotifications: protectedProcedure
    .input(
      z
        .object({
          digestEnabled: z.boolean().optional(),
          inviteAcceptedNotify: z.boolean().optional(),
        })
        .refine((value) => Object.values(value).some((v) => v !== undefined), {
          message: "Nothing to update",
        }),
    )
    .mutation(async ({ ctx, input }) => {
      return db.user.update({
        where: { id: ctx.session.user.id },
        data: input,
        select: { digestEnabled: true, inviteAcceptedNotify: true },
      });
    }),

  /** Moves onboarding forward; it never goes back. */
  advanceOnboarding: protectedProcedure
    .input(z.object({ step: z.number().int().min(1).max(ONBOARDING_COMPLETE) }))
    .mutation(async ({ ctx, input }) => {
      await db.user.updateMany({
        where: { id: ctx.session.user.id, onboardingStep: { lt: input.step } },
        data: { onboardingStep: input.step },
      });
      return { ok: true as const };
    }),

  /**
   * Permanently deletes the caller's account. The typed email must match.
   * Owned trees (members, relationships, invitations, collaborators, activity)
   * cascade with the user; activity the user wrote in other trees stays, as
   * "Deleted user". Pictures are removed from R2 afterwards.
   */
  deleteAccount: protectedProcedure
    .input(z.object({ email: z.string().trim().toLowerCase().max(320) }))
    .mutation(async ({ ctx, input }) => {
      await deleteUserCompletely(ctx.session.user.id, async (tx) => {
        const user = await tx.user.findUniqueOrThrow({
          where: { id: ctx.session.user.id },
          select: { email: true },
        });
        if (user.email.toLowerCase() !== input.email) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "The email address doesn't match" });
        }
      });
      return { ok: true as const };
    }),
});
