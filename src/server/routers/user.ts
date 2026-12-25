import { TRPCError } from "@trpc/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { configuredOAuthProviders } from "@/lib/auth.config";
import { db } from "@/lib/db";
import { userPictureOrDefault } from "@/lib/user-picture";
import { ONBOARDING_COMPLETE } from "@/lib/onboarding";
import { PASSWORD_MIN_LENGTH } from "@/lib/password-policy";
import { PHOTO_MAX_BYTES, PHOTO_TYPES, type PhotoContentType } from "@/lib/photo";
import { getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { avatarPrefix, createPhotoUploadUrl, deletePhotoByUrl } from "@/lib/r2";
import { broadcastTreeEvent } from "@/lib/realtime";
import { deleteUserCompletely } from "@/server/account-delete";
import { getAccountStatus } from "@/server/account-status";
import { optimiseAvatar } from "@/server/photo-optimise";
import { linkedGenders } from "@/server/linked-gender";
import { protectedProcedure, router } from "@/server/trpc";


const profileSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
  avatarUrl: true,
  password: true,
  digestEnabled: true,
  inviteAcceptedNotify: true,
  onboardingStep: true,
  accounts: { select: { provider: true } },
  _count: { select: { trees: true } },
} as const;

export const userRouter = router({
  /** The caller's own plan name and its limits. */
  plan: protectedProcedure.query(async ({ ctx }) => {
    const plan = await getPlan(ctx.session.user.id);
    return { plan, ...PLAN_LIMITS[plan] };
  }),

  /** The caller's profile, for the nav, settings and onboarding. */
  me: protectedProcedure.query(async ({ ctx }) => {
    const user = await db.user.findUniqueOrThrow({
      where: { id: ctx.session.user.id },
      select: profileSelect,
    });
    const genders = await linkedGenders([user.id]);
    const { password, accounts, image, avatarUrl, _count, ...rest } = user;
    return {
      ...rest,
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
   * Saves the display name and/or avatar. A new avatarUrl must be an upload from
   * avatarUploadUrl: it's resized to 128 × 128 WebP, and the previous avatar is
   * deleted. avatarUrl: null removes the avatar.
   */
  updateProfile: protectedProcedure
    .input(
      z
        .object({
          name: z.string().trim().min(1, "Enter a name").max(100).optional(),
          avatarUrl: z.url().max(500).nullable().optional(),
        })
        .refine((value) => value.name !== undefined || value.avatarUrl !== undefined, {
          message: "Nothing to update",
        }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const current = await db.user.findUniqueOrThrow({
        where: { id: userId },
        select: { avatarUrl: true },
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

      await db.user.update({
        where: { id: userId },
        data: { name: input.name, avatarUrl },
      });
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
