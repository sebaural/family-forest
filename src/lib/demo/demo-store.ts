import type { inferRouterInputs } from "@trpc/server";
import { memberLabel, RELATIONSHIP_NOUN, relationshipPhrase } from "@/lib/activity-text";
import {
  DEMO_LINKS,
  DEMO_PEOPLE,
  DEMO_SELF_ID,
  DEMO_TREE_ID,
  DEMO_TREE_NAME,
  DEMO_USER_ID,
} from "@/lib/demo/demo-family";
import { defaultAvatar, memberFullName } from "@/lib/member-format";
import { RELATIVE_NOUN, relativeEdge } from "@/lib/relationship-kind";
import {
  addEdge,
  buildKinship,
  edgeAsKind,
  kindError,
  NEW_MEMBER_ID,
  subjectView,
} from "@/lib/relationship-rules";
import type { AppRouter } from "@/server/routers/_app";
import type { Member, Relationship, RouterOutputs } from "@/trpc/types";

type Inputs = inferRouterInputs<AppRouter>;
type Activity = RouterOutputs["activity"]["list"][number];
/** The slice of the real API the demo answers, with the real input and output types. */
type DemoApi = {
  [R in keyof Inputs & keyof RouterOutputs]?: {
    [P in keyof Inputs[R] & keyof RouterOutputs[R]]?: (input: Inputs[R][P]) => RouterOutputs[R][P];
  };
};

export class DemoError extends Error {
  constructor(
    readonly code: "BAD_REQUEST" | "NOT_FOUND" | "PRECONDITION_FAILED",
    message: string,
  ) {
    super(message);
  }
}

/** As in the server's activity router. */
const ACTIVITY_LIMIT = 50;

const SEEDED_AT = new Date("2026-01-01T00:00:00.000Z");
const utcDay = (day: string) => new Date(`${day}T00:00:00.000Z`);

/** On update, undefined leaves a date as it is and null clears it. */
function changedDate(value: string | null | undefined, current: Date | null): Date | null {
  if (value === undefined) return current;
  return value === null ? null : new Date(value);
}

/**
 * The live demo's data: one in-memory tree that behaves like the server's
 * routers for a tree's owner. Nothing is sent or saved; it goes with the page.
 */
export function createDemoStore() {
  let nextId = 1;
  const newId = (kind: string) => `demo-${kind}-${nextId++}`;

  let treeName = DEMO_TREE_NAME;
  let members: Member[] = DEMO_PEOPLE.map(({ born, died, ...person }) => ({
    treeId: DEMO_TREE_ID,
    id: person.id,
    firstName: person.firstName,
    middleName: null,
    lastName: person.lastName,
    gender: person.gender,
    birthDate: utcDay(born),
    deathDate: died ? utcDay(died) : null,
    birthPlace: person.birthPlace ?? null,
    bio: person.bio ?? null,
    photoUrl: null,
    accountPhotoUrl: null,
    userId: person.id === DEMO_SELF_ID ? DEMO_USER_ID : null,
    role: "VIEWER",
    createdAt: SEEDED_AT,
    updatedAt: SEEDED_AT,
  }));
  let relationships: Relationship[] = DEMO_LINKS.map(([type, fromId, toId]) => ({
    id: newId("link"),
    treeId: DEMO_TREE_ID,
    type,
    fromId,
    toId,
  }));
  let activity: Activity[] = [];

  const myGender = () => members.find((member) => member.userId === DEMO_USER_ID)?.gender;

  function log(action: string, description: string) {
    const entry: Activity = {
      id: newId("activity"),
      action,
      description,
      createdAt: new Date(),
      actorName: "You",
      actorImage: null,
    };
    activity = [entry, ...activity].slice(0, ACTIVITY_LIMIT);
  }

  function findMember(memberId: string): Member {
    const member = members.find(({ id }) => id === memberId);
    if (!member) throw new DemoError("NOT_FOUND", "Member not found");
    return member;
  }

  function changeMember(memberId: string, changes: Partial<Member>): Member {
    const changed = { ...findMember(memberId), ...changes, updatedAt: new Date() };
    members = members.map((member) => (member.id === memberId ? changed : member));
    return changed;
  }

  function treeRow() {
    return {
      id: DEMO_TREE_ID,
      name: treeName,
      description: null,
      ownerId: DEMO_USER_ID,
      joinToken: null,
      createdAt: SEEDED_AT,
      updatedAt: SEEDED_AT,
    };
  }

  return {
    trees: {
      get: () => ({
        ...treeRow(),
        members: members
          .map(({ id, firstName, middleName, lastName }) => ({ id, firstName, middleName, lastName }))
          .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName)),
        ownerMemberCount: members.length,
        locked: false,
        owner: { id: DEMO_USER_ID, name: "You", email: "", image: defaultAvatar(myGender()) },
        collaborators: [],
        role: "OWNER" as const,
        // The demo has no plan, so nothing asks the visitor to upgrade.
        memberLimit: Infinity,
        collaboratorLimit: Infinity,
        photoUploadsEnabled: false,
      }),
      update: (input) => {
        treeName = input.name?.trim() || treeName;
        return treeRow();
      },
    },

    members: {
      list: () => ({ members: [...members], nextCursor: undefined }),

      add: (input) => {
        const links = input.links ?? [];
        // The same checks as the server: each link counts the ones before it.
        const kinship = buildKinship(relationships);
        const subject = { id: NEW_MEMBER_ID, birthDate: input.birthDate ?? null };
        const targets = links.map((link) => findMember(link.memberId));
        links.forEach((link, i) => {
          const ruleError = kindError(subjectView(kinship, targets[i]), subject, link.as);
          if (ruleError) throw new DemoError("BAD_REQUEST", ruleError);
          addEdge(kinship, relativeEdge(link.as, link.memberId, NEW_MEMBER_ID));
        });

        const now = new Date();
        const member: Member = {
          id: newId("member"),
          treeId: DEMO_TREE_ID,
          firstName: input.firstName,
          middleName: input.middleName ?? null,
          lastName: input.lastName,
          gender: input.gender ?? null,
          birthDate: changedDate(input.birthDate, null),
          deathDate: changedDate(input.deathDate, null),
          birthPlace: input.birthPlace ?? null,
          bio: input.bio ?? null,
          photoUrl: null,
          accountPhotoUrl: null,
          userId: null,
          role: "VIEWER",
          createdAt: now,
          updatedAt: now,
        };
        members = [...members, member];
        relationships = [
          ...relationships,
          ...links.map((link) => ({
            id: newId("link"),
            treeId: DEMO_TREE_ID,
            ...relativeEdge(link.as, link.memberId, member.id),
          })),
        ];
        const phrases = links.map((link, i) => `${RELATIVE_NOUN[link.as]} of ${memberLabel(targets[i])}`);
        log(
          "MEMBER_ADDED",
          `You added ${memberLabel(member, true)}${phrases.length ? ` as ${phrases.join(", ")}` : ""}`,
        );
        return member;
      },

      update: ({ memberId, birthDate, deathDate, ...fields }) => {
        const before = findMember(memberId);
        const changes = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
        const after = changeMember(memberId, {
          ...changes,
          birthDate: changedDate(birthDate, before.birthDate),
          deathDate: changedDate(deathDate, before.deathDate),
        });
        const renamed = memberLabel(before) !== memberLabel(after);
        log(
          "MEMBER_UPDATED",
          `You updated ${memberLabel(before)}${renamed ? ` (now ${memberLabel(after)})` : ""}`,
        );
        return after;
      },

      remove: ({ memberId }) => {
        const member = findMember(memberId);
        members = members.filter(({ id }) => id !== memberId);
        relationships = relationships.filter(({ fromId, toId }) => fromId !== memberId && toId !== memberId);
        log("MEMBER_DELETED", `You removed ${memberLabel(member)}`);
        return { id: memberId };
      },

      setRole: ({ memberId, role }) => {
        changeMember(memberId, { role });
        return { ok: true as const };
      },

      linkSelf: ({ memberId, linked }) => {
        const member = findMember(memberId);
        // An account is at most one person per tree: the link moves here.
        if (linked) {
          members = members.map((other) =>
            other.userId === DEMO_USER_ID ? { ...other, userId: null } : other,
          );
        }
        changeMember(memberId, { userId: linked ? DEMO_USER_ID : null });
        log(
          "MEMBER_UPDATED",
          linked
            ? `You marked ${memberLabel(member)} as yourself`
            : `You unlinked yourself from ${memberLabel(member)}`,
        );
        return { ok: true as const };
      },
    },

    relationships: {
      list: () => [...relationships],

      add: ({ fromId, toId, type }) => {
        const from = findMember(fromId);
        const to = findMember(toId);
        const { kind } = edgeAsKind({ type, fromId, toId });
        // Covers duplicates, loops, a third parent and impossible birth dates.
        const ruleError = kindError(subjectView(buildKinship(relationships), from), to, kind);
        if (ruleError) throw new DemoError("BAD_REQUEST", ruleError);
        const relationship: Relationship = { id: newId("link"), treeId: DEMO_TREE_ID, type, fromId, toId };
        relationships = [...relationships, relationship];
        log("RELATIONSHIP_ADDED", `You linked ${relationshipPhrase(type, from, to)}`);
        return relationship;
      },

      setType: ({ relationshipId, type }) => {
        const current = relationships.find(({ id }) => id === relationshipId);
        if (!current) throw new DemoError("NOT_FOUND", "Relationship not found");
        if (current.type === "PARENT_CHILD") {
          throw new DemoError("BAD_REQUEST", "A parent link can't become a couple");
        }
        if (current.type === type) return current;
        const updated: Relationship = { ...current, type };
        relationships = relationships.map((other) => (other.id === relationshipId ? updated : other));
        const phrase = relationshipPhrase(type, findMember(current.fromId), findMember(current.toId));
        log("RELATIONSHIP_UPDATED", `You marked ${phrase}`);
        return updated;
      },

      remove: ({ relationshipId }) => {
        const relationship = relationships.find(({ id }) => id === relationshipId);
        if (!relationship) throw new DemoError("NOT_FOUND", "Relationship not found");
        relationships = relationships.filter(({ id }) => id !== relationshipId);
        const from = memberFullName(findMember(relationship.fromId));
        const to = memberFullName(findMember(relationship.toId));
        const between =
          relationship.type === "PARENT_CHILD" ? `${from} and their child ${to}` : `${from} and ${to}`;
        log(
          "RELATIONSHIP_REMOVED",
          `You removed the ${RELATIONSHIP_NOUN[relationship.type]} between ${between}`,
        );
        return { id: relationshipId };
      },
    },

    activity: {
      list: () => activity.map((entry) => ({ ...entry, actorImage: defaultAvatar(myGender()) })),
    },

    users: {
      me: () => ({
        id: DEMO_USER_ID,
        name: "You",
        firstName: "You",
        middleName: null,
        lastName: "",
        email: "",
        birthDate: null,
        birthPlace: null,
        bio: null,
        gender: myGender() ?? null,
        digestEnabled: false,
        inviteAcceptedNotify: false,
        onboardingStep: 3,
        avatar: defaultAvatar(myGender()),
        hasUploadedAvatar: false,
        hasPassword: false,
        ownsTree: true,
        providers: [],
        account: null,
      }),
    },
  } satisfies DemoApi;
}

export type DemoStore = ReturnType<typeof createDemoStore>;
